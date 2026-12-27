import logging
import os
import secrets
from datetime import timedelta
from pathlib import Path

from dotenv import load_dotenv
from flask import Flask, jsonify, render_template, request
from flask import url_for as flask_url_for
from flask_wtf.csrf import CSRFError
from sqlalchemy import event
from sqlalchemy.engine import Engine
from werkzeug.exceptions import HTTPException
from werkzeug.middleware.proxy_fix import ProxyFix

from .database import prepare_database
from .extensions import csrf, db, limiter
from .language import current_language, translate

ROOT = Path(__file__).resolve().parent.parent


@event.listens_for(Engine, "connect")
def set_sqlite_options(connection, _record):
    if type(connection).__module__.startswith("sqlite3"):
        cursor = connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA busy_timeout=5000")
        cursor.close()


def read_secret_key(data_dir, production):
    key = os.environ.get("SECRET_KEY", "")
    if key and key != "change-me":
        return key
    if production:
        raise RuntimeError("Set SECRET_KEY to a long random value before running in production.")
    path = data_dir / "secret_key"
    if not path.exists():
        path.write_text(secrets.token_hex(32), encoding="utf-8")
    return path.read_text(encoding="utf-8").strip()


def create_app(overrides=None):
    load_dotenv(ROOT / ".env")
    overrides = overrides or {}
    production = os.environ.get("APP_ENV", "development") == "production"
    data_dir = Path(overrides.get("DATA_DIR") or os.environ.get("DATA_DIR") or ROOT / "instance").resolve()
    for name in ("photos", "voices", "avatars"):
        (data_dir / name).mkdir(parents=True, exist_ok=True)

    app = Flask(__name__)
    database = os.environ.get("DATABASE_URL") or f"sqlite:///{(data_dir / 'bindu.db').as_posix()}"
    app.config.update(
        SECRET_KEY=overrides.get("SECRET_KEY") or read_secret_key(data_dir, production),
        SQLALCHEMY_DATABASE_URI=database,
        DATA_DIR=data_dir,
        MAX_CONTENT_LENGTH=15 * 1024 * 1024,
        MAX_FORM_MEMORY_SIZE=200 * 1024,
        SEND_FILE_MAX_AGE_DEFAULT=timedelta(days=365),
        PERMANENT_SESSION_LIFETIME=timedelta(days=180),
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        SESSION_COOKIE_SECURE=production,
        WTF_CSRF_TIME_LIMIT=None,
        RATELIMIT_STORAGE_URI=os.environ.get("RATELIMIT_STORAGE_URI") or "memory://",
        RATELIMIT_HEADERS_ENABLED=True,
        UNUSED_PHOTO_DAYS=int(os.environ.get("GUEST_PHOTO_DAYS") or 1),
        MAX_GIFTS=100,
        DEVELOPER_NAME=os.environ.get("DEVELOPER_NAME") or "MD Shahidul Khan Pappo",
        DEVELOPER_URL=os.environ.get("DEVELOPER_URL") or "",
        REMOVE_BACKGROUND=True,
    )
    app.config.update(overrides)
    app.config["DATA_DIR"] = data_dir
    if os.environ.get("TRUST_PROXY") == "1":
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    db.init_app(app)
    csrf.init_app(app)
    limiter.init_app(app)

    from . import accounts, api, commands, group, pages
    app.register_blueprint(pages.bp)
    app.register_blueprint(accounts.bp)
    app.register_blueprint(api.bp)
    app.register_blueprint(group.bp)
    commands.register(app)

    if not production:
        with app.app_context():
            prepare_database()

    register_helpers(app)
    register_errors(app)
    return app


def register_helpers(app):
    from .auth import current_user

    def versioned_url(endpoint, **values):
        if endpoint == "static" and "filename" in values:
            path = Path(app.static_folder) / values["filename"]
            if path.is_file():
                values["v"] = int(path.stat().st_mtime)
        return flask_url_for(endpoint, **values)

    @app.context_processor
    def shared_values():
        return {"url_for": versioned_url, "user": current_user(), "language": current_language()}

    app.jinja_env.globals.update(_=translate, dict=dict)

    @app.after_request
    def security_headers(response):
        response.headers.setdefault(
            "Content-Security-Policy",
            "default-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self' blob:; "
            "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'")
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("Referrer-Policy", "same-origin")
        response.headers.setdefault("Permissions-Policy", "camera=(self), microphone=(self), geolocation=()")
        if request.is_secure:
            response.headers.setdefault("Strict-Transport-Security", "max-age=31536000")
        if request.endpoint != "static" and "Cache-Control" not in response.headers:
            response.headers["Cache-Control"] = "no-store"
        return response


def register_errors(app):
    messages = {
        400: ("That request could not be read", "Go back, reload the page and try again."),
        403: ("You can't open this", "It belongs to someone else, or you need to log in first."),
        404: ("There is nothing here", "The link may be mistyped, or the gift was deleted or has expired."),
        413: ("That file is too big", "Choose a file under 15 MB."),
        429: ("Too many tries", "Wait a minute, then try again."),
        500: ("Something broke on our side", "Your saved gifts are safe. Try again in a moment."),
    }

    @app.errorhandler(HTTPException)
    def show_error(error):
        code = error.code or 500
        title, hint = messages.get(code, (error.name, "Go back and try again."))
        if isinstance(error, CSRFError):
            title, hint = "This page has been open too long", "Reload the page and try again."
        title, hint = translate(title), translate(hint)
        if request.path.startswith("/api/"):
            return jsonify(error=f"{title}. {hint}"), code
        return render_template("error.html", title=title, hint=hint), code
