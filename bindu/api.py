import secrets
import uuid
from datetime import datetime, timedelta, timezone

from flask import Blueprint, abort, current_app, jsonify, request, send_from_directory, session, url_for
from sqlalchemy.exc import IntegrityError

from .auth import owner_key
from .extensions import db, limiter
from .language import translate
from .look import clean_look
from .models import REACTIONS, Addition, Gift, GiftPhoto, Photo, Reaction, Reply, now
from .photos import PhotoError, add_photo, cutout_status, delete_gift, delete_photo_if_unused, delete_voice, folder

bp = Blueprint("api", __name__, url_prefix="/api")
MAX_SCENES = 5
MAX_GROUP_PHOTOS = 10
MAX_ADDITIONS = 40
VOICE_BYTES = 4 * 1024 * 1024


def fail(message, code=400):
    return jsonify(error=translate(message)), code


def body():
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}


def text(data, key, limit):
    value = data.get(key)
    if not isinstance(value, str):
        return ""
    lines = [" ".join(line.split()) for line in value.replace("\x00", "").splitlines()]
    return "\n".join(line for line in lines if line)[:limit].strip()


def moment(data, key):
    value = data.get(key)
    if not value:
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if parsed.tzinfo is None:
            raise ValueError
        return parsed.astimezone(timezone.utc).replace(tzinfo=None)
    except (ValueError, AttributeError, OverflowError):
        return False


def my_photo(photo_id):
    photo = db.session.get(Photo, photo_id)
    if not photo or photo.owner != owner_key():
        abort(404)
    return photo


def my_gift(slug):
    gift = Gift.query.filter_by(slug=slug).first()
    if not gift or gift.owner != owner_key():
        abort(404)
    return gift


def send_photo(photo, kind):
    if kind not in ("full", "cutout"):
        abort(404)
    response = send_from_directory(folder(current_app, photo.id), f"{kind}.webp", mimetype="image/webp")
    response.headers["Cache-Control"] = "private, max-age=3600"
    return response


def photo_json(photo):
    status = cutout_status(photo)
    result = {"id": photo.id, "cutout": status, "full_url": url_for("api.photo_file", photo_id=photo.id, kind="full")}
    if status == "ready":
        result["cutout_url"] = url_for("api.photo_file", photo_id=photo.id, kind="cutout")
    return result


@bp.post("/photos")
@limiter.limit("20 per minute; 150 per day")
def upload():
    file = request.files.get("photo")
    if not file or not file.filename:
        return fail("Choose a photo first.")
    try:
        photo = add_photo(current_app._get_current_object(), file.stream, owner_key(create=True))
    except PhotoError as error:
        return fail(str(error), 422)
    return jsonify(photo_json(photo)), 201


@bp.get("/photos/<photo_id>")
def photo_status(photo_id):
    return jsonify(photo_json(my_photo(photo_id)))


@bp.get("/photos/<photo_id>/<kind>.webp")
def photo_file(photo_id, kind):
    return send_photo(my_photo(photo_id), kind)


def read_scenes(data):
    raw = data.get("scenes")
    if not isinstance(raw, list):
        raw = [{"photo_id": data.get("photo_id"), "message": data.get("message")}]
    raw = [item for item in raw if isinstance(item, dict)]
    if not raw:
        abort(404)
    if len(raw) > MAX_SCENES:
        return None
    return [(my_photo(str(item.get("photo_id") or "")), text(item, "message", 200)) for item in raw]


def fill(gift, data, scenes):
    gift.recipient = text(data, "recipient", 60).replace("\n", " ")
    gift.sender = text(data, "sender", 60).replace("\n", " ")
    gift.look = clean_look(data.get("look"))
    gift.passcode_hint = text(data, "passcode_hint", 120).replace("\n", " ") or None
    gift.photo_id, gift.message = scenes[0][0].id, scenes[0][1]
    gift.more = [GiftPhoto(photo_id=photo.id, message=message, position=i)
                 for i, (photo, message) in enumerate(scenes[1:], 1)]

    opens_at = moment(data, "opens_at")
    if opens_at is False:
        return "Choose the opening date again."
    if opens_at and opens_at > now() + timedelta(days=366):
        return "The opening date can be at most one year from now."
    gift.opens_at = opens_at

    if "expires_days" in data:
        days = data["expires_days"]
        if days not in (None, 1, 7, 30, 365):
            return "Choose how long the link should work."
        gift.expires_at = max(now(), opens_at or now()) + timedelta(days=days) if days else None
    elif gift.expires_at and opens_at and opens_at >= gift.expires_at:
        return "The gift would expire before it opens. Change one of the two dates."

    if "passcode" in data:
        passcode = data["passcode"]
        if not isinstance(passcode, str) or (passcode and not 4 <= len(passcode) <= 40):
            return "Use 4 to 40 characters for the passcode."
        gift.set_passcode(passcode)
    return None


def saved(gift, code=200):
    return jsonify(slug=gift.slug, url=url_for("pages.gift", slug=gift.slug, _external=True)), code


@bp.post("/gifts")
@limiter.limit("20 per minute; 200 per day")
def create_gift():
    data = body()
    scenes = read_scenes(data)
    if scenes is None:
        return fail("A gift can hold 5 of your photos. Remove one, then save again.")
    if data.get("consent") is not True:
        return fail("Confirm that you may use these photos, then save again.")
    if Gift.query.filter_by(owner=owner_key()).count() >= current_app.config["MAX_GIFTS"]:
        return fail("You have reached the limit of saved gifts. Delete one, then save again.", 409)
    gift = Gift(owner=owner_key(), consent_at=now())
    source = Gift.query.filter_by(slug=str(data.get("style_of") or "")).first()
    if source and source.owner != gift.owner:
        gift.source_id = source.id
    error = fill(gift, data, scenes)
    if error:
        return fail(error)
    db.session.add(gift)
    db.session.commit()
    return saved(gift, 201)


@bp.put("/gifts/<slug>")
@limiter.limit("30 per minute")
def update_gift(slug):
    gift = my_gift(slug)
    data = body()
    old_ids = {photo.id for photo, _ in gift.own_scenes}
    scenes = read_scenes(data)
    if scenes is None:
        return fail("A gift can hold 5 of your photos. Remove one, then save again.")
    error = fill(gift, data, scenes)
    if error:
        db.session.rollback()
        return fail(error)
    db.session.commit()
    for photo_id in old_ids - {photo.id for photo, _ in scenes}:
        delete_photo_if_unused(current_app._get_current_object(), db.session.get(Photo, photo_id))
    return saved(gift)


@bp.delete("/gifts/<slug>")
def remove_gift(slug):
    delete_gift(current_app._get_current_object(), my_gift(slug))
    return "", 204


def voice_type(start):
    if start.startswith(b"\x1a\x45\xdf\xa3"):
        return "webm"
    if start[4:8] == b"ftyp":
        return "m4a"
    if start.startswith(b"OggS"):
        return "ogg"
    return None


@bp.post("/gifts/<slug>/voice")
@limiter.limit("10 per minute; 60 per day")
def add_voice(slug):
    gift = my_gift(slug)
    file = request.files.get("voice")
    sound = file.read(VOICE_BYTES + 1) if file else b""
    kind = voice_type(sound[:12])
    if not kind:
        return fail("The recording could not be read. Record it again.", 422)
    if len(sound) > VOICE_BYTES:
        return fail("The recording is too long. Keep it under one minute.", 413)
    app = current_app._get_current_object()
    old, name = gift.voice, f"{uuid.uuid4().hex}.{kind}"
    (app.config["DATA_DIR"] / "voices" / name).write_bytes(sound)
    gift.voice = name
    db.session.commit()
    delete_voice(app, old)
    return "", 201


@bp.delete("/gifts/<slug>/voice")
def remove_voice(slug):
    gift = my_gift(slug)
    old, gift.voice = gift.voice, None
    db.session.commit()
    delete_voice(current_app._get_current_object(), old)
    return "", 204


@bp.post("/gifts/<slug>/group")
@limiter.limit("20 per minute")
def open_group(slug):
    gift = my_gift(slug)
    if not gift.join_code:
        gift.join_code = secrets.token_urlsafe(12)
        db.session.commit()
    return jsonify(url=url_for("group.join", code=gift.join_code, _external=True),
                   manage=url_for("group.manage", slug=gift.slug))


@bp.post("/join/<code>")
@limiter.limit("6 per minute; 40 per day")
def add_to_group(code):
    gift = Gift.query.filter_by(join_code=code).first()
    if not gift or gift.expired:
        return fail("This gift is no longer taking additions.", 404)
    name = text(request.form, "name", 60).replace("\n", " ")
    message = text(request.form, "message", 200)
    file = request.files.get("photo")
    has_photo = bool(file and file.filename)
    if not name:
        return fail("Enter your name.")
    if not message and not has_photo:
        return fail("Add a photo or write a few words.")
    if has_photo and request.form.get("consent") != "1":
        return fail("Confirm that you may use this photo, then send again.")
    if len(gift.additions) >= MAX_ADDITIONS:
        return fail("This gift already has all the additions it can hold.", 409)
    photo = None
    if has_photo:
        try:
            photo = add_photo(current_app._get_current_object(), file.stream, gift.owner)
        except PhotoError as error:
            return fail(str(error), 422)
    db.session.add(Addition(gift_id=gift.id, photo_id=photo.id if photo else None, name=name, message=message))
    db.session.commit()
    return "", 201


@bp.post("/gifts/<slug>/reactions")
@limiter.limit("20 per minute; 200 per day")
def react(slug):
    from .pages import can_open
    gift = Gift.query.filter_by(slug=slug).first()
    kind = body().get("kind")
    if not gift or gift.expired or not can_open(gift) or gift.owner == owner_key():
        abort(404)
    if not isinstance(kind, str) or kind not in REACTIONS:
        return fail("Choose one of the reactions.")
    sent = session.get("reacted", [])
    mark = f"{slug}:{kind}"
    if mark not in sent:
        session["reacted"] = (sent + [mark])[-60:]
        wanted = {"gift_id": gift.id, "kind": kind}
        if not Reaction.query.filter_by(**wanted).update({"total": Reaction.total + 1}):
            db.session.add(Reaction(**wanted, total=1))
        try:
            db.session.commit()
        except IntegrityError:
            db.session.rollback()
            Reaction.query.filter_by(**wanted).update({"total": Reaction.total + 1})
            db.session.commit()
    return "", 201


@bp.post("/gifts/<slug>/replies")
@limiter.limit("5 per minute; 40 per day")
def reply(slug):
    from .pages import can_open
    gift = Gift.query.filter_by(slug=slug).first()
    if not gift or gift.expired or not can_open(gift):
        abort(404)
    message = text(body(), "text", 300)
    if not message:
        return fail("Write something first.")
    if len(gift.replies) >= 50:
        return fail("This gift has all the replies it can hold.", 409)
    db.session.add(Reply(gift_id=gift.id, text=message))
    db.session.commit()
    return "", 201
