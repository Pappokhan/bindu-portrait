import re

from flask import (Blueprint, abort, current_app, flash, redirect, render_template, request, send_from_directory,
                   url_for)
from sqlalchemy.exc import IntegrityError
from werkzeug.security import check_password_hash, generate_password_hash

from .api import text
from .auth import current_user, owner_key, sign_in, sign_out
from .badges import collect
from .extensions import db, limiter
from .language import translate
from .look import CHOICES, ELEMENTS, THEMES
from .models import Gift, Reply, User
from .occasions import coming_up
from .photos import PhotoError, add_avatar, delete_avatar, erase_owner

bp = Blueprint("accounts", __name__)
EMAIL = re.compile(r"[^@\s]+@[^@\s]+\.[^@\s]+")
DUMMY_HASH = generate_password_hash("not a real password")


def password_problem(password):
    if len(password) < 8:
        return "Use at least 8 characters for the password."
    if len(password) > 200:
        return "Use at most 200 characters for the password."
    return None


def read_email():
    return request.form.get("email", "").strip().lower()


def email_problem(email):
    if not EMAIL.fullmatch(email) or len(email) > 254:
        return "Enter a full email address, like name@example.com."
    return None


def read_name():
    return text(request.form, "name", 60).replace("\n", " ")


def next_page():
    target = request.args.get("next", "")
    if re.fullmatch(r"/(?![/\\])[^\\\s]*", target):
        return target
    return url_for("accounts.profile")


def ask_to_log_in():
    return redirect(url_for("accounts.login", next=request.path))


@bp.get("/signup")
def signup():
    return redirect(url_for("accounts.register"))


@bp.route("/register", methods=["GET", "POST"])
@limiter.limit("10 per hour", methods=["POST"])
def register():
    if current_user():
        return redirect(url_for("accounts.profile"))
    error = None
    name, email = read_name(), read_email()
    if request.method == "POST":
        password = request.form.get("password", "")
        if not name:
            error = "Enter your name."
        elif password != request.form.get("confirm", ""):
            error = "The two passwords are different. Type them again."
        error = error or email_problem(email) or password_problem(password)
        if not error:
            user = User(email=email, name=name)
            user.set_password(password)
            db.session.add(user)
            try:
                db.session.commit()
            except IntegrityError:
                db.session.rollback()
                error = "That email already has an account. Log in instead."
            else:
                sign_in(user)
                flash(translate("Welcome, {name}. Your account is ready.", name=user.display_name))
                return redirect(next_page())
    return render_template("register.html", error=error, name=name, email=email), 400 if error else 200


@bp.route("/login", methods=["GET", "POST"])
@limiter.limit("10 per minute; 60 per hour", methods=["POST"])
def login():
    if current_user():
        return redirect(next_page())
    error = None
    email = read_email()
    if request.method == "POST":
        user = User.query.filter_by(email=email).first()
        password = request.form.get("password", "")[:200]
        if check_password_hash(user.password_hash if user else DUMMY_HASH, password) and user:
            sign_in(user)
            return redirect(next_page())
        error = "The email or password is wrong."
    return render_template("login.html", error=error, email=email), 400 if error else 200


@bp.post("/logout")
def logout():
    sign_out()
    flash(translate("You are logged out."))
    return redirect(url_for("pages.home"))


def card_of(user):
    return clean_card(user.card_shape, user.card_theme)


def clean_card(shape, theme):
    shape = shape if shape in CHOICES["shape"] else "circle"
    theme = theme if theme in dict(THEMES) else "Night"
    return shape, theme


@bp.get("/profile")
def profile():
    user = current_user()
    if not user:
        return ask_to_log_in()
    key = owner_key()
    gifts, facts, badges = collect(key)
    recent = [gift for gift in gifts if not gift.expired][:4]
    replies = (Reply.query.join(Gift, Gift.id == Reply.gift_id).filter(Gift.owner == key)
               .add_entity(Gift).order_by(Reply.id.desc()).limit(3).all())
    soon = [item for item in coming_up(key) if item.get("id")][:3]
    shape, theme = card_of(user)
    names = {key: name for _, items in ELEMENTS for key, name in items}
    return render_template("profile.html", totals=facts, recent=recent, badges=badges, replies=replies, soon=soon,
                           shape=shape, theme=theme, colors=dict(THEMES)[theme], names=names)


@bp.get("/profile/photo.webp")
def avatar():
    user = current_user()
    if not user or not user.avatar:
        abort(404)
    response = send_from_directory(current_app.config["DATA_DIR"] / "avatars", user.avatar, mimetype="image/webp")
    response.headers["Cache-Control"] = "private, max-age=86400"
    return response


@bp.route("/profile/edit", methods=["GET", "POST"])
@limiter.limit("20 per minute", methods=["POST"])
def edit_profile():
    user = current_user()
    if not user:
        return ask_to_log_in()
    if request.method == "GET":
        return render_template("edit_profile.html", error=None, name=user.name or "", bio=user.bio or "", email=user.email,
                               elements=ELEMENTS, themes=THEMES, card=card_of(user))
    app = current_app._get_current_object()
    name, bio, email = read_name(), text(request.form, "bio", 200), read_email()
    card = clean_card(request.form.get("card_shape"), request.form.get("card_theme"))
    error = email_problem(email) if name else "Enter your name."
    if not error and email != user.email:
        if not user.check_password(request.form.get("current", "")[:200]):
            error = "To change your email, enter your current password."
        elif User.query.filter(User.email == email, User.id != user.id).first():
            error = "That email already has an account. Use another one."
    old, new = user.avatar, None
    file = request.files.get("avatar")
    if not error and file and file.filename:
        try:
            new = add_avatar(app, file.stream)
        except PhotoError as problem:
            error = str(problem)
    if not error:
        user.name, user.bio, user.email = name, bio or None, email
        user.card_shape, user.card_theme = card
        if new or request.form.get("remove_avatar"):
            user.avatar = new
        try:
            db.session.commit()
        except IntegrityError:
            db.session.rollback()
            delete_avatar(app, new)
            error = "That email already has an account. Use another one."
        else:
            if user.avatar != old:
                delete_avatar(app, old)
            flash(translate("Profile saved."))
            return redirect(url_for("accounts.profile"))
    return render_template("edit_profile.html", error=error, name=name, bio=bio, email=email,
                           elements=ELEMENTS, themes=THEMES, card=card), 400


@bp.route("/account", methods=["GET", "POST"])
@limiter.limit("10 per minute", methods=["POST"])
def account():
    user = current_user()
    if not user:
        return ask_to_log_in()
    error = None
    if request.method == "POST":
        if not user.check_password(request.form.get("current", "")[:200]):
            error = "Your current password is wrong."
        elif request.form.get("action") == "delete":
            app = current_app._get_current_object()
            erase_owner(app, owner_key())
            picture = user.avatar
            db.session.delete(user)
            db.session.commit()
            delete_avatar(app, picture)
            sign_out()
            flash(translate("Your account and everything in it was deleted."))
            return redirect(url_for("pages.home"))
        else:
            password = request.form.get("password", "")
            error = password_problem(password)
            if not error:
                user.set_password(password)
                db.session.commit()
                sign_in(user)
                flash(translate("Password changed. Other devices are logged out."))
                return redirect(url_for("accounts.account"))
    return render_template("account.html", error=error), 400 if error else 200
