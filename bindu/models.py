import secrets
import uuid
from datetime import datetime, timezone

from werkzeug.security import check_password_hash, generate_password_hash

from .extensions import db

REACTIONS = {"love": "❤️", "laugh": "😂", "cry": "🥹", "wow": "😮", "party": "🎉"}
ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"


def now():
    return datetime.now(timezone.utc).replace(tzinfo=None)


def new_slug():
    return "".join(secrets.choice(ALPHABET) for _ in range(10))


class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(254), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    name = db.Column(db.String(60))
    bio = db.Column(db.String(200))
    avatar = db.Column(db.String(60))
    card_shape = db.Column(db.String(20))
    card_theme = db.Column(db.String(20))
    session_version = db.Column(db.Integer, nullable=False, default=1)
    created_at = db.Column(db.DateTime, nullable=False, default=now)

    @property
    def display_name(self):
        return self.name or self.email.split("@")[0]

    @property
    def initial(self):
        return self.display_name[0].upper()

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)
        self.session_version = secrets.randbelow(2**31 - 1) + 1

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)


class Photo(db.Model):
    id = db.Column(db.String(32), primary_key=True, default=lambda: uuid.uuid4().hex)
    owner = db.Column(db.String(64), nullable=False, index=True)
    cutout = db.Column(db.String(10), nullable=False, default="none")
    created_at = db.Column(db.DateTime, nullable=False, default=now)


class Gift(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    slug = db.Column(db.String(16), unique=True, nullable=False, default=new_slug)
    owner = db.Column(db.String(64), nullable=False, index=True)
    photo_id = db.Column(db.String(32), db.ForeignKey("photo.id"), nullable=False, index=True)
    recipient = db.Column(db.String(60), nullable=False, default="")
    sender = db.Column(db.String(60), nullable=False, default="")
    message = db.Column(db.String(200), nullable=False, default="")
    look = db.Column(db.JSON, nullable=False)
    passcode_hash = db.Column(db.String(255))
    passcode_hint = db.Column(db.String(120))
    voice = db.Column(db.String(60))
    join_code = db.Column(db.String(24), index=True)
    source_id = db.Column(db.Integer, index=True)
    consent_at = db.Column(db.DateTime)
    opens_at = db.Column(db.DateTime)
    expires_at = db.Column(db.DateTime, index=True)
    views = db.Column(db.Integer, nullable=False, default=0)
    created_at = db.Column(db.DateTime, nullable=False, default=now)
    photo = db.relationship(Photo)
    more = db.relationship("GiftPhoto", cascade="all, delete-orphan", order_by="GiftPhoto.position")
    additions = db.relationship("Addition", cascade="all, delete-orphan", order_by="Addition.id")
    reactions = db.relationship("Reaction", cascade="all, delete-orphan", order_by="Reaction.id")
    replies = db.relationship("Reply", cascade="all, delete-orphan", order_by="Reply.id.desc()")

    @property
    def own_scenes(self):
        return [(self.photo, self.message), *((item.photo, item.message) for item in self.more)]

    @property
    def approved(self):
        return [item for item in self.additions if item.approved]

    @property
    def waiting_additions(self):
        return [item for item in self.additions if not item.approved]

    @property
    def scenes(self):
        return self.own_scenes + [(item.photo, item.caption) for item in self.approved if item.photo]

    @property
    def inspired(self):
        return Gift.query.filter_by(source_id=self.id).count()

    @property
    def expired(self):
        return self.expires_at is not None and self.expires_at <= now()

    @property
    def waiting(self):
        return self.opens_at is not None and self.opens_at > now()

    @property
    def opens_in(self):
        return max(0, round((self.opens_at - now()).total_seconds())) if self.opens_at else 0

    def set_passcode(self, passcode):
        self.passcode_hash = generate_password_hash(passcode) if passcode else None

    def check_passcode(self, passcode):
        return check_password_hash(self.passcode_hash, passcode)


class GiftPhoto(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    gift_id = db.Column(db.Integer, db.ForeignKey("gift.id"), nullable=False, index=True)
    photo_id = db.Column(db.String(32), db.ForeignKey("photo.id"), nullable=False, index=True)
    position = db.Column(db.Integer, nullable=False)
    message = db.Column(db.String(200), nullable=False, default="")
    photo = db.relationship(Photo)


class Addition(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    gift_id = db.Column(db.Integer, db.ForeignKey("gift.id"), nullable=False, index=True)
    photo_id = db.Column(db.String(32), db.ForeignKey("photo.id"), index=True)
    name = db.Column(db.String(60), nullable=False)
    message = db.Column(db.String(200), nullable=False, default="")
    approved = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime, nullable=False, default=now)
    photo = db.relationship(Photo)

    @property
    def caption(self):
        return f"{self.message}\n{self.name}" if self.message else self.name


class Reaction(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    gift_id = db.Column(db.Integer, db.ForeignKey("gift.id"), nullable=False, index=True)
    kind = db.Column(db.String(10), nullable=False)
    total = db.Column(db.Integer, nullable=False, default=0)
    __table_args__ = (db.UniqueConstraint("gift_id", "kind"),)

    @property
    def emoji(self):
        return REACTIONS[self.kind]


class Occasion(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    owner = db.Column(db.String(64), nullable=False, index=True)
    person = db.Column(db.String(60), nullable=False)
    kind = db.Column(db.String(20), nullable=False)
    month = db.Column(db.Integer, nullable=False)
    day = db.Column(db.Integer, nullable=False)


class Reply(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    gift_id = db.Column(db.Integer, db.ForeignKey("gift.id"), nullable=False, index=True)
    text = db.Column(db.String(300), nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=now)
