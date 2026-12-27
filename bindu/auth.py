import uuid

from flask import g, session

from .extensions import db
from .models import Gift, Occasion, Photo, User


def current_user():
    if "user" not in g:
        g.user = None
        if "uid" in session:
            user = db.session.get(User, session["uid"])
            if user and user.session_version == session.get("version"):
                g.user = user
            else:
                session.pop("uid", None)
                session.pop("version", None)
    return g.user


def owner_key(create=False):
    user = current_user()
    if user:
        return f"user:{user.id}"
    if "guest" not in session and create:
        session["guest"] = uuid.uuid4().hex
        session.permanent = True
    return f"guest:{session['guest']}" if "guest" in session else None


def sign_in(user):
    guest = session.get("guest")
    if guest:
        for model in (Gift, Photo, Occasion):
            model.query.filter_by(owner=f"guest:{guest}").update({"owner": f"user:{user.id}"})
        db.session.commit()
    session.clear()
    session.permanent = True
    session["uid"] = user.id
    session["version"] = user.session_version
    g.user = user


def sign_out():
    session.clear()
    g.user = None
