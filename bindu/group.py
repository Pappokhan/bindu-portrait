from datetime import datetime, timedelta, timezone

from flask import Blueprint, Response, abort, current_app, redirect, render_template, request, url_for

from .api import MAX_GROUP_PHOTOS, my_gift, send_photo, text
from .auth import owner_key
from .extensions import db, limiter
from .language import translate
from .models import Addition, Gift, Occasion
from .occasions import KINDS, coming_up, next_personal
from .photos import delete_photo_if_unused

bp = Blueprint("group", __name__)


@bp.get("/j/<code>")
def join(code):
    gift = Gift.query.filter_by(join_code=code).first()
    if not gift or gift.expired:
        abort(404)
    return render_template("join.html", gift=gift, code=code)


@bp.get("/gifts/<slug>/group")
def manage(slug):
    gift = my_gift(slug)
    link = url_for("group.join", code=gift.join_code, _external=True) if gift.join_code else None
    return render_template("group.html", gift=gift, link=link, full=request.args.get("full"))


def my_addition(slug, number):
    gift = my_gift(slug)
    item = db.session.get(Addition, number)
    if not item or item.gift_id != gift.id:
        abort(404)
    return gift, item


@bp.get("/gifts/<slug>/group/<int:number>.webp")
def addition_photo(slug, number):
    _, item = my_addition(slug, number)
    if not item.photo:
        abort(404)
    return send_photo(item.photo, "full")


@bp.post("/gifts/<slug>/group/<int:number>")
def decide(slug, number):
    gift, item = my_addition(slug, number)
    if request.form.get("action") == "approve":
        used = sum(1 for other in gift.approved if other.photo)
        if item.photo and not item.approved and used >= MAX_GROUP_PHOTOS:
            return redirect(url_for("group.manage", slug=slug, full=1))
        item.approved = True
        db.session.commit()
    elif request.form.get("action") == "remove":
        photo = item.photo
        db.session.delete(item)
        db.session.commit()
        delete_photo_if_unused(current_app._get_current_object(), photo)
    return redirect(url_for("group.manage", slug=slug))


@bp.post("/gifts/<slug>/group/close")
def close(slug):
    gift = my_gift(slug)
    gift.join_code = None
    db.session.commit()
    return redirect(url_for("group.manage", slug=slug))


@bp.route("/dates", methods=["GET", "POST"])
@limiter.limit("20 per minute", methods=["POST"])
def dates():
    error = None
    if request.method == "POST":
        key = owner_key(create=True)
        person = text(request.form, "person", 60).replace("\n", " ")
        try:
            when = datetime.strptime(request.form.get("date", ""), "%Y-%m-%d")
        except ValueError:
            when = None
        if not person:
            error = "Enter their name."
        elif not when:
            error = "Choose the date."
        elif request.form.get("kind") not in KINDS:
            error = "Choose what the day is."
        elif Occasion.query.filter_by(owner=key).count() >= 100:
            error = "You have saved 100 dates. Remove one, then add again."
        else:
            db.session.add(Occasion(owner=key, person=person, kind=request.form["kind"], month=when.month, day=when.day))
            db.session.commit()
            return redirect(url_for("group.dates"))
    return render_template("dates.html", soon=coming_up(owner_key()), kinds=KINDS, error=error), 400 if error else 200


def my_date(number):
    item = db.session.get(Occasion, number)
    if not item or item.owner != owner_key():
        abort(404)
    return item


@bp.post("/dates/<int:number>/remove")
def remove_date(number):
    db.session.delete(my_date(number))
    db.session.commit()
    return redirect(url_for("group.dates"))


def calendar_text(value):
    for old, new in (("\\", "\\\\"), (";", "\\;"), (",", "\\,"), ("\n", " "), ("\r", " ")):
        value = value.replace(old, new)
    return value


@bp.get("/dates/<int:number>.ics")
def calendar_file(number):
    item = my_date(number)
    when = next_personal(item)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    title = calendar_text(f"{item.person}: {translate(KINDS[item.kind])}")
    link = url_for("pages.create", idea=item.kind, _external=True)
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Bindu//Dates//EN", "BEGIN:VEVENT",
             f"UID:bindu-date-{item.id}@{request.host.split(':')[0]}", f"DTSTAMP:{stamp}",
             f"DTSTART;VALUE=DATE:{when:%Y%m%d}", f"DTEND;VALUE=DATE:{when + timedelta(days=1):%Y%m%d}",
             "RRULE:FREQ=YEARLY", f"SUMMARY:{title}", f"DESCRIPTION:{calendar_text(link)}", f"URL:{link}",
             "BEGIN:VALARM", "ACTION:DISPLAY", f"DESCRIPTION:{title}", "TRIGGER:-P2D", "END:VALARM",
             "END:VEVENT", "END:VCALENDAR", ""]
    return Response("\r\n".join(lines), mimetype="text/calendar",
                    headers={"Content-Disposition": "attachment; filename=bindu-date.ics"})
