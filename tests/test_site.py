from pathlib import Path
import html
import io
import re
from datetime import timedelta

import pytest
from PIL import Image

from bindu import create_app
from bindu.database import prepare_database
from bindu.extensions import db
from bindu.look import clean_look
from bindu.models import Addition, Gift, GiftPhoto, Occasion, Photo, Reaction, now
from bindu.occasions import nth_sunday
from bindu.photos import clean_up, folder


@pytest.fixture()
def app(tmp_path):
    app = create_app({"TESTING": True, "DATA_DIR": str(tmp_path), "WTF_CSRF_ENABLED": False,
                      "RATELIMIT_ENABLED": False, "REMOVE_BACKGROUND": False,
                      "SQLALCHEMY_DATABASE_URI": f"sqlite:///{(tmp_path / 'test.db').as_posix()}"})
    yield app
    with app.app_context():
        db.session.remove()
        db.engine.dispose()


def picture(kind="JPEG", size=(300, 400), color=(200, 120, 90)):
    data = io.BytesIO()
    Image.new("RGB", size, color).save(data, kind)
    data.seek(0)
    return data


def upload(client, data=None, name="me.jpg"):
    return client.post("/api/photos", data={"photo": (data or picture(), name)})


def make_gift(client, **extra):
    photo = upload(client).get_json()
    response = client.post("/api/gifts", json={"photo_id": photo["id"], "message": "শুভ জন্মদিন", "consent": True, **extra})
    assert response.status_code == 201, response.get_json()
    return response.get_json()["slug"]


def test_pages_open(app):
    client = app.test_client()
    for path in ("/", "/create", "/gifts", "/login", "/register", "/privacy", "/healthz", "/robots.txt", "/app.webmanifest", "/dates", "/mirror"):
        assert client.get(path).status_code == 200, path
    assert client.get("/nothing").status_code == 404
    assert client.get("/account").status_code == 302


def test_footer_names_the_developer(app):
    client = app.test_client()
    assert "MD Shahidul Khan Pappo" in client.get("/").text
    app.config["DEVELOPER_URL"] = "https://example.com"
    assert 'href="https://example.com"' in client.get("/privacy").text


def test_upload_strips_metadata(app):
    image = Image.new("RGB", (300, 200), "red")
    exif = Image.Exif()
    exif[0x010F] = "SecretCamera"
    data = io.BytesIO()
    image.save(data, "JPEG", exif=exif)
    data.seek(0)
    photo = upload(app.test_client(), data).get_json()
    with app.app_context():
        saved = (folder(app, photo["id"]) / "full.webp").read_bytes()
    assert b"SecretCamera" not in saved


@pytest.mark.parametrize("data", [io.BytesIO(b"not a photo"), picture(size=(20, 20)), picture("GIF")])
def test_bad_uploads_are_refused(app, data):
    data.seek(0)
    response = upload(app.test_client(), data)
    assert response.status_code == 422 and response.get_json()["error"]


def test_too_big_upload(app):
    assert upload(app.test_client(), io.BytesIO(b"x" * (16 * 1024 * 1024))).status_code == 413


def test_gift_views_replies_and_delete(app):
    owner, friend = app.test_client(), app.test_client()
    slug = make_gift(owner, recipient="Maya")
    assert "Maya" in friend.get(f"/g/{slug}").text
    friend.get(f"/g/{slug}")
    owner.get(f"/g/{slug}")
    with app.app_context():
        gift = Gift.query.one()
        assert gift.views == 1
        photo_folder = folder(app, gift.photo_id)
    assert friend.get(f"/g/{slug}/photo/0.webp").status_code == 200
    assert friend.post(f"/api/gifts/{slug}/replies", json={"text": "<b>Thanks</b>"}).status_code == 201
    assert "&lt;b&gt;Thanks" in owner.get("/gifts").text
    assert friend.delete(f"/api/gifts/{slug}").status_code == 404
    assert friend.get(f"/create?edit={slug}").status_code == 404
    assert owner.delete(f"/api/gifts/{slug}").status_code == 204
    assert not photo_folder.exists()
    assert friend.get(f"/g/{slug}").status_code == 404


def test_passcode_protects_photo(app):
    owner, friend = app.test_client(), app.test_client()
    slug = make_gift(owner, passcode="rose1")
    assert "Unlock" in friend.get(f"/g/{slug}").text
    assert friend.get(f"/g/{slug}/photo/0.webp").status_code == 403
    assert friend.post(f"/api/gifts/{slug}/replies", json={"text": "hi"}).status_code == 404
    assert friend.post(f"/g/{slug}", data={"passcode": "wrong"}).status_code == 403
    assert friend.post(f"/g/{slug}", data={"passcode": "rose1"}).status_code == 302
    assert friend.get(f"/g/{slug}/photo/0.webp").status_code == 200
    with app.app_context():
        photo_id = Gift.query.one().photo_id
    assert owner.put(f"/api/gifts/{slug}", json={"photo_id": photo_id, "passcode": "other1"}).status_code == 200
    assert friend.get(f"/g/{slug}/photo/0.webp").status_code == 403


def test_opening_date_and_expiry(app):
    owner, friend = app.test_client(), app.test_client()
    later = (now() + timedelta(hours=3)).isoformat() + "Z"
    slug = make_gift(owner, opens_at=later, expires_days=1)
    assert "data-countdown" in friend.get(f"/g/{slug}").text
    assert friend.get(f"/g/{slug}/photo/0.webp").status_code == 403
    with app.app_context():
        gift = Gift.query.one()
        gift.opens_at, gift.expires_at = None, now() - timedelta(minutes=1)
        db.session.commit()
    assert friend.get(f"/g/{slug}").status_code == 404
    with app.app_context():
        assert clean_up(app) == (1, 0)
        assert Photo.query.count() == 0


def test_unused_photos_are_cleaned(app):
    upload(app.test_client())
    with app.app_context():
        photo = Photo.query.one()
        photo.created_at = now() - timedelta(days=3)
        db.session.commit()
        assert clean_up(app) == (0, 1)


def test_photos_belong_to_their_owner(app):
    photo = upload(app.test_client()).get_json()
    stranger = app.test_client()
    stranger.get("/")
    assert stranger.get(photo["full_url"]).status_code == 404
    assert stranger.post("/api/gifts", json={"photo_id": photo["id"]}).status_code == 404


def test_account_takes_guest_gifts(app):
    client = app.test_client()
    slug = make_gift(client)
    login = {"email": "Me@Example.com", "password": "long enough"}
    assert client.post("/register", data={**login, "name": "Me", "confirm": "long enough"}).status_code == 302
    assert slug in client.get("/gifts").text
    client.post("/logout")
    assert slug not in client.get("/gifts").text
    assert client.post("/login", data={**login, "password": "nope"}).status_code == 400
    other = app.test_client()
    assert other.post("/login", data=login).status_code == 302
    assert slug in other.get("/gifts").text
    client.post("/login", data=login)
    client.post("/account", data={"current": "long enough", "password": "even longer"})
    assert other.get("/account").status_code == 302
    assert client.get("/account").status_code == 200
    client.post("/account", data={"current": "even longer", "action": "delete"})
    with app.app_context():
        assert Gift.query.count() == Photo.query.count() == 0


def test_several_photos(app):
    owner, friend = app.test_client(), app.test_client()
    ids = [upload(owner).get_json()["id"] for _ in range(6)]
    scenes = [{"photo_id": item, "message": f"Part {i}"} for i, item in enumerate(ids)]
    assert owner.post("/api/gifts", json={"scenes": scenes, "consent": True}).status_code == 400
    slug = owner.post("/api/gifts", json={"scenes": scenes[:3], "consent": True}).get_json()["slug"]
    assert "Part 2" in friend.get(f"/g/{slug}").text
    assert friend.get(f"/g/{slug}/photo/2.webp").status_code == 200
    assert friend.get(f"/g/{slug}/photo/3.webp").status_code == 404
    assert owner.put(f"/api/gifts/{slug}", json={"scenes": [scenes[2], scenes[4]]}).status_code == 200
    with app.app_context():
        assert {photo.id for photo in Photo.query.all()} == {ids[2], ids[3], ids[4], ids[5]}
        Photo.query.update({"created_at": now() - timedelta(days=3)})
        db.session.commit()
        assert clean_up(app) == (0, 2)
    assert owner.delete(f"/api/gifts/{slug}").status_code == 204
    with app.app_context():
        assert Photo.query.count() == GiftPhoto.query.count() == 0


def test_voice_message(app):
    owner, friend = app.test_client(), app.test_client()
    slug = make_gift(owner, passcode="rose1", passcode_hint="Our first <flower>")
    link = f"/api/gifts/{slug}/voice"

    def send(client, data):
        return client.post(link, data={"voice": (io.BytesIO(data), "voice.webm")})

    assert send(owner, b"<html>").status_code == 422
    assert send(friend, b"\x1a\x45\xdf\xa3abc").status_code == 404
    assert send(owner, b"\x1a\x45\xdf\xa3" + b"0" * (4 * 1024 * 1024)).status_code == 413
    assert send(owner, b"\x1a\x45\xdf\xa3abc").status_code == 201
    assert "Our first &lt;flower&gt;" in friend.get(f"/g/{slug}").text
    assert friend.get(f"/g/{slug}/voice").status_code == 403
    response = owner.get(f"/g/{slug}/voice")
    assert response.status_code == 200 and response.mimetype == "audio/webm"
    response.close()
    voices = app.config["DATA_DIR"] / "voices"
    assert len(list(voices.iterdir())) == 1
    owner.delete(f"/api/gifts/{slug}")
    assert not list(voices.iterdir())


def test_first_version_database_is_upgraded(app):
    with app.app_context():
        for table, column in (("gift", "voice"), ("gift", "passcode_hint"), ("gift", "consent_at"), ("user", "name"), ("user", "bio"),
                              ("user", "avatar"), ("user", "card_shape"), ("user", "card_theme")):
            db.session.execute(db.text(f'ALTER TABLE "{table}" DROP COLUMN {column}'))
        db.session.execute(db.text("DROP TABLE gift_photo"))
        db.session.commit()
        prepare_database()
        prepare_database()
    slug = make_gift(app.test_client(), passcode_hint="ok")
    assert app.test_client().get(f"/g/{slug}").status_code == 200


def join(client, email="maya@example.com", **extra):
    data = {"name": "Maya", "email": email, "password": "long enough", "confirm": "long enough", **extra}
    return client.post("/register", data=data)


def test_registration_and_next_page(app):
    client = app.test_client()
    assert join(client, name=" ").status_code == 400
    assert join(client, confirm="different").status_code == 400
    assert join(client, email="maya").status_code == 400
    assert join(client).headers["Location"] == "/profile"
    assert "Maya" in client.get("/profile").text
    assert '"sender": "Maya"' in client.get("/create").text
    other = app.test_client()
    assert join(other).status_code == 400
    assert other.get("/profile").headers["Location"] == "/login?next=/profile"
    login = {"email": "maya@example.com", "password": "long enough"}
    for target in ("//evil.example", "https://evil.example", "/\\evil.example"):
        visitor = app.test_client()
        assert visitor.post("/login", query_string={"next": target}, data=login).headers["Location"] == "/profile"
    assert other.post("/login?next=/create", data=login).headers["Location"] == "/create"


def test_edit_profile(app):
    client, other = app.test_client(), app.test_client()
    join(client)
    join(other, email="taken@example.com")
    avatars = app.config["DATA_DIR"] / "avatars"
    form = {"name": "Maya Khan", "bio": "<i>Hello</i>", "email": "maya@example.com"}

    def save(**extra):
        return client.post("/profile/edit", data={**form, **extra})

    assert save(avatar=(picture(), "me.jpg")).status_code == 302
    page = client.get("/profile").text
    assert "Maya Khan" in page and "&lt;i&gt;Hello" in page
    first = list(avatars.iterdir())
    assert len(first) == 1
    assert client.get("/profile/photo.webp").status_code == 200
    assert other.get("/profile/photo.webp").status_code == 404
    assert save(avatar=(picture(), "me.jpg")).status_code == 302
    assert len(list(avatars.iterdir())) == 1 and list(avatars.iterdir()) != first
    assert save(avatar=(io.BytesIO(b"bad"), "me.jpg")).status_code == 400
    assert save(name="").status_code == 400
    assert save(email="new@example.com").status_code == 400
    assert save(email="taken@example.com", current="long enough").status_code == 400
    assert save(email="new@example.com", current="long enough", remove_avatar="1").status_code == 302
    assert not list(avatars.iterdir())
    form["email"] = "new@example.com"
    save(avatar=(picture(), "me.jpg"))
    client.post("/account", data={"current": "long enough", "action": "delete"})
    assert not list(avatars.iterdir())


def test_friends_add_to_a_gift(app):
    owner, friend, stranger = (app.test_client() for _ in range(3))
    slug = make_gift(owner, recipient="Maya", sender="Pappo")
    assert "Maya" not in friend.get(f"/g/{slug}").text.split("</head>")[0]
    assert friend.post(f"/api/gifts/{slug}/group").status_code == 404
    code = owner.post(f"/api/gifts/{slug}/group").get_json()["url"].rsplit("/", 1)[-1]
    assert "Maya" in friend.get(f"/j/{code}").text
    link = f"/api/join/{code}"
    assert friend.post(link, data={"name": "Rafi"}).status_code == 400
    assert friend.post(link, data={"name": "Rafi", "photo": (picture(), "a.jpg")}).status_code == 400
    assert friend.post(link, data={"name": "Rafi", "message": "Be happy", "consent": "1",
                                   "photo": (picture(), "a.jpg")}).status_code == 201
    assert friend.post(link, data={"name": "Tuli", "message": "<b>Hi</b>"}).status_code == 201
    assert "Be happy" not in stranger.get(f"/g/{slug}").text
    assert stranger.get(f"/g/{slug}/photo/1.webp").status_code == 404
    with app.app_context():
        first, second = [item.id for item in Addition.query.order_by(Addition.id)]
        Photo.query.update({"created_at": now() - timedelta(days=3)})
        db.session.commit()
        assert clean_up(app) == (0, 0)
        photo_id = Gift.query.one().photo_id
    assert owner.get(f"/gifts/{slug}/group/{first}.webp").status_code == 200
    for path in (f"/gifts/{slug}/group/{first}.webp", f"/gifts/{slug}/group"):
        assert friend.get(path).status_code == 404
    assert friend.post(f"/gifts/{slug}/group/{first}", data={"action": "approve"}).status_code == 404
    for number in (first, second):
        assert owner.post(f"/gifts/{slug}/group/{number}", data={"action": "approve"}).status_code == 302
    page = stranger.get(f"/g/{slug}").text
    assert "Be happy" in page and "&lt;b&gt;Hi" in page
    assert stranger.get(f"/g/{slug}/photo/1.webp").status_code == 200
    assert owner.put(f"/api/gifts/{slug}", json={"photo_id": photo_id}).status_code == 200
    assert stranger.get(f"/g/{slug}/photo/1.webp").status_code == 200
    owner.post(f"/gifts/{slug}/group/close")
    assert friend.post(link, data={"name": "Late", "message": "x"}).status_code == 404
    owner.delete(f"/api/gifts/{slug}")
    with app.app_context():
        assert Photo.query.count() == Addition.query.count() == 0


def test_using_a_design_copies_only_the_style(app):
    owner, friend = app.test_client(), app.test_client()
    look = {"shape": "letters", "letters": "SECRET NAME", "question": "Private?", "bg": "#123456"}
    slug = make_gift(owner, sender="Pappo", look=look, passcode="rose1", message="Hidden words")
    locked = friend.get(f"/create?style={slug}&back=1").text
    assert "#123456" not in locked and '"recipient": "Pappo"' not in locked
    friend.post(f"/g/{slug}", data={"passcode": "rose1"})
    page = friend.get(f"/create?style={slug}&back=1").text
    assert "#123456" in page and '"recipient": "Pappo"' in page
    assert not any(word in page for word in ("SECRET NAME", "Private?", "Hidden words"))
    make_gift(friend, style_of=slug)
    make_gift(owner, style_of=slug)
    with app.app_context():
        assert Gift.query.filter_by(slug=slug).one().inspired == 1


def test_personal_touches_are_checked(app):
    ink = [[0, 0, 500, 500, 1000, 1000], [1, 2], [0, 0, 2000, 1], ["a", "b", "c", "d"], "x"]
    look = clean_look({"ink": ink, "since": "2020-02-14", "secret": "Meet me", "cover": "hold"})
    assert look["ink"] == [ink[0]] and look["since"] == "2020-02-14" and look["depth"] is True
    assert clean_look({"ink": [[1, 1] * 2000], "since": "3020-01-01"})["ink"] == []
    assert clean_look({"since": "3020-01-01"})["since"] == clean_look({"since": 5})["since"] == ""
    owner, friend = app.test_client(), app.test_client()
    slug = make_gift(owner, look=look)
    page = friend.get(f"/g/{slug}").text
    assert "Meet me" in page and 'id="thumb"' in page and 'id="together"' in page
    page = friend.get(f"/create?style={slug}").text
    assert "Meet me" not in page and "2020-02-14" not in page and '"ink": []' in page


def test_reactions_and_badges(app):
    owner, friend = app.test_client(), app.test_client()
    join(owner)
    slug = make_gift(owner, look={"shape": "kantha", "prize": "Dinner"})
    link = f"/api/gifts/{slug}/reactions"
    assert "Dinner" in friend.get(f"/g/{slug}").text
    assert owner.post(link, json={"kind": "love"}).status_code == 404
    assert friend.post(link, json={"kind": "nope"}).status_code == 400
    assert friend.post(link, json={"kind": ["love"]}).status_code == 400
    for kind in ("love", "love", "wow"):
        assert friend.post(link, json={"kind": kind}).status_code == 201
    app.test_client().post(link, json={"kind": "love"})
    assert "❤️ 2" in owner.get("/gifts").text
    page = owner.get("/profile").text
    assert "Badges: 2 of 9" in page and "Kantha stitch" in page
    owner.get("/language/bn")
    page = owner.get("/profile").text
    assert "ব্যাজ" in page and "First gift" not in page
    owner.delete(f"/api/gifts/{slug}")
    with app.app_context():
        assert Reaction.query.count() == 0


def test_profile_card_and_mirror_photo(app):
    client, other = app.test_client(), app.test_client()
    join(client)
    form = {"name": "Maya", "email": "maya@example.com"}
    client.post("/profile/edit", data={**form, "card_shape": "alpona", "card_theme": "Sea"})
    page = client.get("/profile").text
    assert 'data-shape="alpona"' in page and "theme-sea" in page
    client.post("/profile/edit", data={**form, "card_shape": "<x>", "card_theme": "Nope"})
    page = client.get("/profile").text
    assert 'data-shape="circle"' in page and "theme-night" in page
    photo = upload(client).get_json()["id"]
    assert photo in client.get(f"/create?photo={photo}").text
    assert photo not in other.get(f"/create?photo={photo}").text.split('id="start"')[1]


def test_gift_cover_keeps_its_own_styles():
    css = (Path(__file__).parent.parent / "bindu/static/css/site.css").read_text()
    assert not [line for line in css.splitlines() if line.strip().startswith(".card ")]


def test_dates_and_calendar(app):
    client, other = app.test_client(), app.test_client()
    assert client.post("/dates", data={"person": "Ma", "date": "bad", "kind": "birthday"}).status_code == 400
    assert client.post("/dates", data={"person": "Ma; X", "date": "2000-02-29", "kind": "birthday"}).status_code == 302
    assert "Ma; X" in client.get("/dates").text
    with app.app_context():
        number = Occasion.query.one().id
    calendar = client.get(f"/dates/{number}.ics").text
    assert "RRULE:FREQ=YEARLY" in calendar and "SUMMARY:Ma\\; X" in calendar
    assert other.get(f"/dates/{number}.ics").status_code == 404
    assert other.post(f"/dates/{number}/remove").status_code == 404
    assert client.post(f"/dates/{number}/remove").status_code == 302
    assert (nth_sunday(2027, 5, 2).day, nth_sunday(2027, 8, 1).day) == (9, 1)


def test_consent_and_erase(app):
    client = app.test_client()
    photo = upload(client).get_json()
    assert client.post("/api/gifts", json={"photo_id": photo["id"]}).status_code == 400
    make_gift(client)
    client.post("/dates", data={"person": "Ma", "date": "2000-05-01", "kind": "birthday"})
    assert client.post("/erase").status_code == 302
    with app.app_context():
        assert Gift.query.count() == Photo.query.count() == Occasion.query.count() == 0


def test_bangla_pages(app):
    client = app.test_client()
    assert client.get("/language/bn?next=//evil.example").headers["Location"] == "/"
    slug = make_gift(client)
    pages = ("/", "/create", "/gifts", "/dates", "/mirror", "/privacy", "/login", "/register", f"/gifts/{slug}/group",
             f"/g/{slug}", "/nope")
    allowed = {"Bindu", "English", "MD", "Shahidul", "Khan", "Pappo", "WhatsApp", "Facebook", "JPG", "PNG",
               "WebP", "MB", "QR", "Made", "with"}
    for path in pages:
        page = client.get(path).text
        assert '<html lang="bn">' in page
        body = re.sub(r"<script.*?</script>|<[^>]+>", " ", page.split("</head>")[1], flags=re.S)
        left = set(re.findall(r"[A-Za-z]{2,}", html.unescape(body))) - allowed
        assert not left, (path, left)
    assert client.post("/api/gifts", json={"photo_id": "x"}).get_json()["error"].startswith("এখানে")
    client.get("/language/en")
    assert "Coming up" in client.get("/").text


def test_bad_input_is_cleaned(app):
    look = clean_look({"reveal": "x", "detail": 99999, "seconds": True, "bg": "red;}", "beat": "yes"})
    assert (look["reveal"], look["detail"], look["seconds"], look["bg"], look["beat"]) == ("scan", 240, 7, "#0c0a14", True)
    client = app.test_client()
    slug = make_gift(client, message="</script><script>alert(1)</script>")
    assert "<script>alert(1)" not in client.get(f"/g/{slug}").text
    photo = upload(client).get_json()
    for extra in ({"opens_at": "soon"}, {"expires_days": 9}, {"passcode": "abc"}, {"passcode": 5}):
        assert client.post("/api/gifts", json={"photo_id": photo["id"], "consent": True, **extra}).status_code == 400
    assert client.post("/api/gifts", json=[1]).status_code == 404


def test_csrf_and_headers(tmp_path):
    app = create_app({"TESTING": True, "DATA_DIR": str(tmp_path), "REMOVE_BACKGROUND": False})
    client = app.test_client()
    assert client.post("/login", data={"email": "a@b.co", "password": "x"}).status_code == 400
    assert upload(client).status_code == 400
    headers = client.get("/").headers
    assert "default-src 'self'" in headers["Content-Security-Policy"]
    assert headers["X-Content-Type-Options"] == "nosniff"


def test_deleted_account_session_cannot_reach_next_account(app):
    first, forgotten, stranger = app.test_client(), app.test_client(), app.test_client()
    join(first, "old@example.com")
    forgotten.post("/login", data={"email": "old@example.com", "password": "long enough"})
    assert forgotten.get("/profile").status_code == 200
    first.post("/account", data={"action": "delete", "current": "long enough"})
    join(stranger, "new@example.com")
    assert stranger.get("/profile").status_code == 200
    assert forgotten.get("/profile").status_code == 302


def test_design_count_starts_fresh_after_delete(app):
    owner, friend = app.test_client(), app.test_client()
    slug = make_gift(owner)
    photo = upload(friend).get_json()["id"]
    copy = {"consent": True, "photo_id": photo, "message": "", "look": {}, "style_of": slug}
    assert friend.post("/api/gifts", json=copy).status_code == 201
    assert "1 made from your design" in owner.get("/gifts").text
    owner.delete(f"/api/gifts/{slug}")
    with app.app_context():
        assert Gift.query.filter(Gift.source_id.isnot(None)).count() == 0


def test_link_previews_are_not_counted_as_people(app):
    owner = app.test_client()
    slug = make_gift(owner)
    for agent in ("WhatsApp/2.23.20.0", "facebookexternalhit/1.1", "TelegramBot (like TwitterBot)"):
        page = app.test_client().get(f"/g/{slug}", headers={"User-Agent": agent})
        assert page.status_code == 200
    assert "Opened by 0 people" in owner.get("/gifts").text
    app.test_client().get(f"/g/{slug}", headers={"User-Agent": "Mozilla/5.0 (Linux; Android 15) Chrome/140 Mobile"})
    assert "Opened by 1 person" in owner.get("/gifts").text


def test_profile_error_keeps_choices(app):
    client = app.test_client()
    join(client)
    page = client.post("/profile/edit", data={"name": "", "email": "maya@example.com", "card_shape": "knit", "card_theme": "Sky"})
    assert page.status_code == 400 and 'data-shape="knit"' in page.text


def test_since_is_always_a_dashed_date():
    assert clean_look({"since": "20240105"})["since"] == "2024-01-05"
