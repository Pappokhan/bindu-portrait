import io
import re

import segno
from flask import (Blueprint, Response, abort, current_app, flash, jsonify, redirect, render_template, request,
                   send_from_directory, session, url_for)

from .api import my_gift, photo_json, send_photo
from .auth import current_user, owner_key
from .extensions import db, limiter
from .language import LANGUAGES, translate
from .look import CHOICES, ELEMENTS, THEMES, clean_look, style_only
from .models import REACTIONS, Gift, Photo
from .occasions import IDEAS, coming_up
from .photos import erase_owner

bp = Blueprint("pages", __name__)
PREVIEW = re.compile(r"bot\b|crawl|spider|preview|facebookexternalhit|facebot|^whatsapp|skypeuripreview|embedly", re.I)


def is_mine(gift):
    return gift.owner == owner_key()


def can_open(gift):
    if is_mine(gift):
        return True
    if gift.waiting:
        return False
    return not gift.passcode_hash or session.get("opened", {}).get(gift.slug) == gift.passcode_hash[-12:]


def find_gift(slug):
    gift = Gift.query.filter_by(slug=slug).first()
    if not gift or gift.expired:
        abort(404)
    return gift


def show_data(gift, scenes):
    voice = url_for("pages.gift_voice", slug=gift.slug, v=gift.voice[:8]) if gift.voice else None
    return {"slug": gift.slug, "scenes": scenes, "recipient": gift.recipient, "sender": gift.sender,
            "voice": voice, "look": clean_look(gift.look)}


@bp.get("/")
def home():
    return render_template("home.html", soon=coming_up(owner_key())[:3], ideas=IDEAS, elements=ELEMENTS)


@bp.get("/create")
def create():
    user = current_user()
    start = {"look": clean_look({}), "sender": user.name if user else ""}
    start["recipient"] = request.args.get("for", "")[:60]
    if request.args.get("idea") in IDEAS:
        start["idea"] = request.args["idea"]
    if request.args.get("element") in CHOICES["shape"]:
        start["look"]["shape"] = request.args["element"]
    ready = db.session.get(Photo, request.args.get("photo", "")[:32])
    if ready and ready.owner == owner_key():
        start["ready"] = photo_json(ready)
    slug = request.args.get("edit")
    style = Gift.query.filter_by(slug=request.args.get("style", "")).first()
    if style and not slug and not style.expired and can_open(style):
        start.update(look=style_only(style.look), style_of=style.slug)
        if request.args.get("back"):
            start["recipient"] = style.sender
    if slug:
        gift = my_gift(slug)
        start = show_data(gift, [{"photo": photo_json(photo), "message": message} for photo, message in gift.own_scenes])
        start.update(has_passcode=bool(gift.passcode_hash), passcode_hint=gift.passcode_hint,
                     opens_at=gift.opens_at.isoformat() + "Z" if gift.opens_at else None,
                     expires_at=gift.expires_at.isoformat() + "Z" if gift.expires_at else None)
    return render_template("create.html", start=start, ideas=IDEAS, elements=ELEMENTS, themes=THEMES)


@bp.get("/mirror")
def mirror():
    return render_template("mirror.html", elements=ELEMENTS, themes=THEMES)


@bp.get("/gifts")
def gifts():
    key = owner_key()
    mine = Gift.query.filter_by(owner=key).order_by(Gift.id.desc()).all() if key else []
    return render_template("gifts.html", gifts=mine)


@bp.get("/g/<slug>")
def gift(slug):
    found = find_gift(slug)
    if not can_open(found):
        return render_template("locked.html", gift=found, wrong=False)
    seen = session.get("seen", [])
    if not is_mine(found) and slug not in seen and not PREVIEW.search(request.user_agent.string):
        session["seen"] = (seen + [slug])[-30:]
        Gift.query.filter_by(id=found.id).update({"views": Gift.views + 1})
        db.session.commit()
    data = show_data(found, [{"photo": url_for("pages.gift_photo", slug=slug, number=i, v=photo.id[:8]), "message": message}
                             for i, (photo, message) in enumerate(found.scenes)])
    wishes = [item for item in found.approved if item.message]
    return render_template("gift.html", gift=found, data=data, mine=is_mine(found), wishes=wishes,
                           reactions=REACTIONS)


@bp.post("/g/<slug>")
@limiter.limit("8 per minute; 60 per day")
def unlock(slug):
    found = find_gift(slug)
    if found.waiting or not found.passcode_hash:
        return redirect(url_for("pages.gift", slug=slug))
    if not found.check_passcode(request.form.get("passcode", "")[:100]):
        return render_template("locked.html", gift=found, wrong=True), 403
    opened = dict(session.get("opened", {}))
    opened[slug] = found.passcode_hash[-12:]
    session["opened"] = dict(list(opened.items())[-20:])
    return redirect(url_for("pages.gift", slug=slug))


@bp.get("/g/<slug>/photo/<int:number>.webp")
def gift_photo(slug, number):
    found = find_gift(slug)
    if not can_open(found):
        abort(403)
    if number >= len(found.scenes):
        abort(404)
    photo = found.scenes[number][0]
    return send_photo(photo, "cutout" if found.look.get("cutout") and photo.cutout == "ready" else "full")


@bp.get("/g/<slug>/voice")
def gift_voice(slug):
    found = find_gift(slug)
    if not can_open(found):
        abort(403)
    if not found.voice:
        abort(404)
    kind = {"webm": "audio/webm", "m4a": "audio/mp4", "ogg": "audio/ogg"}[found.voice.rsplit(".", 1)[-1]]
    response = send_from_directory(current_app.config["DATA_DIR"] / "voices", found.voice, mimetype=kind)
    response.headers["Cache-Control"] = "private, max-age=3600"
    return response


@bp.get("/g/<slug>/qr.svg")
def qr_code(slug):
    my_gift(slug)
    out = io.BytesIO()
    link = url_for("pages.gift", slug=slug, _external=True)
    segno.make(link, error="m").save(out, kind="svg", scale=8, border=3, dark="#2b1650", light="#ffffff")
    return Response(out.getvalue(), mimetype="image/svg+xml")


@bp.get("/app.webmanifest")
def manifest():
    icon = url_for("static", filename="img/icon-512.png")
    response = jsonify(name="Bindu", short_name="Bindu", start_url="/create", display="standalone",
                       background_color="#f9e6eb", theme_color="#f9e6eb",
                       icons=[{"src": icon, "sizes": "512x512", "type": "image/png", "purpose": purpose}
                              for purpose in ("any", "maskable")])
    response.mimetype = "application/manifest+json"
    return response


@bp.get("/language/<code>")
def language(code):
    if code not in LANGUAGES:
        abort(404)
    target = request.args.get("next", "/")
    if not target.startswith("/") or target[1:2] in ("/", "\\") or any(ch.isspace() for ch in target):
        target = "/"
    response = redirect(target)
    response.set_cookie("language", code, max_age=365 * 86400, samesite="Lax",
                        secure=current_app.config["SESSION_COOKIE_SECURE"], httponly=True)
    return response


@bp.post("/erase")
@limiter.limit("5 per minute")
def erase():
    if current_user():
        return redirect(url_for("accounts.account"))
    key = owner_key()
    if key:
        erase_owner(current_app._get_current_object(), key)
    session.clear()
    flash(translate("Everything made in this browser was erased."))
    return redirect(url_for("pages.home"))


@bp.get("/privacy")
def privacy():
    return render_template("privacy.html")


@bp.get("/healthz")
@limiter.exempt
def health():
    db.session.execute(db.text("SELECT 1"))
    return {"status": "ok"}


@bp.get("/robots.txt")
def robots():
    return Response("User-agent: *\nDisallow: /g/\nDisallow: /api/\nDisallow: /gifts\nDisallow: /j/\nDisallow: /dates\n", mimetype="text/plain")
