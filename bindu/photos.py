import io
import logging
import shutil
import threading
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta

from PIL import Image, ImageCms, ImageOps, UnidentifiedImageError

from .extensions import db
from .models import Addition, Gift, GiftPhoto, Occasion, Photo, now

Image.MAX_IMAGE_PIXELS = 60_000_000
SIDE = 1000
MODEL = "u2net_human_seg"
log = logging.getLogger("bindu.photos")
executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="cutout")
state = {"session": None, "cleaned": None}
clean_lock = threading.Lock()


class PhotoError(Exception):
    pass


def folder(app, photo_id):
    return app.config["DATA_DIR"] / "photos" / photo_id


def read_image(stream):
    try:
        source = Image.open(stream, formats=("JPEG", "PNG", "WEBP"))
        if source.format == "JPEG":
            source.draft("RGB", (SIDE * 2, SIDE * 2))
        profile = source.info.get("icc_profile")
        image = ImageOps.exif_transpose(source)
    except UnidentifiedImageError as error:
        raise PhotoError("That file is not a JPG, PNG or WebP photo. Choose another one.") from error
    except Image.DecompressionBombError as error:
        raise PhotoError("That photo has too many pixels. Choose a smaller one.") from error
    except Exception as error:
        raise PhotoError("That photo is damaged and could not be opened. Choose another one.") from error
    if min(image.size) < 80:
        raise PhotoError("That photo is too small. Choose one at least 80 pixels wide and tall.")
    if profile and image.mode == "RGB":
        try:
            image = ImageCms.profileToProfile(image, io.BytesIO(profile), ImageCms.createProfile("sRGB"))
        except (ImageCms.PyCMSError, OSError):
            pass
    image = image.convert("RGBA")
    image.thumbnail((SIDE, SIDE), Image.LANCZOS)
    clean = Image.new("RGBA", image.size)
    clean.paste(image)
    return clean


def crop_to_subject(image):
    box = image.getchannel("A").point(lambda a: 255 if a > 128 else 0).getbbox()
    if not box or (box[2] - box[0]) * (box[3] - box[1]) < 0.02 * image.width * image.height:
        return None
    return image.crop(box)


def save_webp(image, path):
    temporary = path.with_suffix(".tmp")
    image.save(temporary, "WEBP", quality=88, method=4)
    temporary.replace(path)


def add_photo(app, stream, owner):
    image = read_image(stream)
    transparent = image.getchannel("A").getextrema()[0] < 250
    photo = Photo(owner=owner, cutout="pending" if app.config["REMOVE_BACKGROUND"] else "failed")
    db.session.add(photo)
    db.session.flush()
    target = folder(app, photo.id)
    target.mkdir(parents=True)
    try:
        if transparent:
            subject = crop_to_subject(image)
            if subject is None:
                raise PhotoError("That photo is empty: every pixel is transparent. Choose another one.")
            save_webp(subject, target / "cutout.webp")
            photo.cutout = "ready"
            paper = Image.new("RGBA", subject.size, "white")
            paper.alpha_composite(subject)
            save_webp(paper.convert("RGB"), target / "full.webp")
        else:
            save_webp(image.convert("RGB"), target / "full.webp")
        db.session.commit()
    except Exception:
        db.session.rollback()
        shutil.rmtree(target, ignore_errors=True)
        raise
    if photo.cutout == "pending":
        executor.submit(cut_out, app, photo.id)
    executor.submit(clean_sometimes, app)
    return photo


def cut_out(app, photo_id):
    with app.app_context():
        result = "failed"
        try:
            from rembg import new_session, remove
            if state["session"] is None:
                state["session"] = new_session(MODEL)
            path = folder(app, photo_id)
            with Image.open(path / "full.webp") as image:
                subject = crop_to_subject(remove(image.convert("RGB"), session=state["session"]).convert("RGBA"))
            if subject is not None:
                save_webp(subject, path / "cutout.webp")
                result = "ready"
        except (Exception, SystemExit):
            log.exception("Background removal failed for photo %s", photo_id)
        photo = db.session.get(Photo, photo_id)
        if photo:
            photo.cutout = result
            db.session.commit()


def cutout_status(photo):
    if photo.cutout == "pending" and now() - photo.created_at > timedelta(minutes=15):
        photo.cutout = "failed"
        db.session.commit()
    return photo.cutout


def delete_photo_if_unused(app, photo):
    used = photo and any(model.query.filter_by(photo_id=photo.id).first() for model in (Gift, GiftPhoto, Addition))
    if photo and not used:
        photo_id = photo.id
        db.session.delete(photo)
        db.session.commit()
        shutil.rmtree(folder(app, photo_id), ignore_errors=True)


def add_avatar(app, stream):
    image = read_image(stream)
    paper = Image.new("RGBA", image.size, "white")
    paper.alpha_composite(image)
    name = f"{uuid.uuid4().hex}.webp"
    square = ImageOps.fit(paper.convert("RGB"), (400, 400), Image.LANCZOS, centering=(0.5, 0.35))
    save_webp(square, app.config["DATA_DIR"] / "avatars" / name)
    return name


def delete_avatar(app, name):
    if name:
        (app.config["DATA_DIR"] / "avatars" / name).unlink(missing_ok=True)


def delete_voice(app, name):
    if name:
        (app.config["DATA_DIR"] / "voices" / name).unlink(missing_ok=True)


def delete_gift(app, gift):
    photos = {photo.id: photo for photo, _ in gift.own_scenes}
    photos.update({item.photo_id: item.photo for item in gift.additions if item.photo})
    voice = gift.voice
    Gift.query.filter_by(source_id=gift.id).update({"source_id": None})
    db.session.delete(gift)
    db.session.commit()
    delete_voice(app, voice)
    for photo in photos.values():
        delete_photo_if_unused(app, photo)


def erase_owner(app, owner):
    for gift in Gift.query.filter_by(owner=owner).all():
        delete_gift(app, gift)
    for photo in Photo.query.filter_by(owner=owner).all():
        delete_photo_if_unused(app, photo)
    Occasion.query.filter_by(owner=owner).delete()
    db.session.commit()


def clean_up(app):
    gifts = Gift.query.filter(Gift.expires_at.isnot(None), Gift.expires_at <= now()).all()
    for gift in gifts:
        delete_gift(app, gift)
    limit = now() - timedelta(days=app.config["UNUSED_PHOTO_DAYS"])
    unused = Photo.query.filter(Photo.created_at < limit, ~Photo.id.in_(db.select(Gift.photo_id)),
                                ~Photo.id.in_(db.select(GiftPhoto.photo_id)),
                                ~Photo.id.in_(db.select(Addition.photo_id).where(Addition.photo_id.isnot(None)))).all()
    for photo in unused:
        delete_photo_if_unused(app, photo)
    return len(gifts), len(unused)


def clean_sometimes(app):
    with clean_lock:
        if state["cleaned"] and now() - state["cleaned"] < timedelta(hours=1):
            return
        state["cleaned"] = now()
    try:
        with app.app_context():
            clean_up(app)
    except Exception:
        log.exception("Cleanup failed")
