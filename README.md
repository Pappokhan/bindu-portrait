# Bindu

Bindu turns a photo into a moving portrait built from hearts, beads, bricks, your own words or emoji. Send the link, and the portrait builds itself while they watch.

## Features

**Portraits**

- 32 elements: 9 shapes, 9 from nature (leaves, butterflies, snowflakes, moons), 9 made by hand (kantha stitch, alpona, knitting, sequins, buttons) and 5 made of lines and words
- Up to 5 photos, each morphing into the next
- 3D portraits that turn when you tilt the phone or move the mouse
- 14 ready-made occasion designs, plus "Surprise me"
- 14 original occasion illustrations and a halftone design
- Live mirror (`/mirror`): turn on the camera to see yourself live in hearts, beads or bricks, then use that photo in a gift

**Gifts**

- 6 covers: button, scratch card, candles (you can blow them out), photo puzzle, yes or no question, and press and hold on a heart
- Voice message (up to 1 minute) and 3 melodies
- Hidden message, handwriting or signature, and a live "together for" counter
- Passcode, hint, opening date, expiry date, replies and QR code
- Group gifts: friends add photos and wishes through an invite link, and you approve each one
- "Make one back": reuse the design of a gift you received in one click
- Export as a video, a picture or a print poster with a QR code

**Fun**

- "Play" button: party mode, drop (or shake the phone), blow the portrait away, and "Catch the hearts", a 20-second game
- Game prize: a secret message that opens at 15 points
- One-tap reactions with 5 emoji, shown in My gifts and on your profile

**Accounts and the rest**

- Registration, login, password change and account deletion
- Profile page with 9 badges, and an editable photo, name, bio, email, card element and card colors
- Dates: save birthdays and get a yearly reminder in your phone calendar
- The whole site in Bangla and English
- A lighter mode that turns on by itself on slow phones, and photos made smaller before upload
- Photo permission check, and "Erase everything" for guests

## Updating from an older version

Copy the `instance` folder from the old folder into the new one. The database updates itself. In production, run `flask --app wsgi init-db` once (Docker does this for you).

## Running on Windows

You need Python 3.11 or later.

**The easy way:** double-click `start.bat`. The first run installs the packages, then the browser opens.

**PyCharm:**

1. Open this folder as a project.
2. Run `pip install -r requirements.txt` in the terminal.
3. Run `run.py`. The site opens at http://127.0.0.1:5000.

The first photo triggers a one-time download of the 168 MB background removal model. To download it in advance:

```
flask --app wsgi download-model
```

## Running on Linux or Mac

```
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python run.py
```

## Putting it online

A `127.0.0.1` link only opens on your own computer. To send gifts to other people, deploy the site to a server. You need one with Docker and at least 2 GB of RAM.

```
cp .env.example .env
python3 -c "import secrets; print(secrets.token_hex(32))"
docker compose up -d --build
```

Put the output of the second command in `SECRET_KEY` in `.env`, then run the third command.

The app runs on `127.0.0.1:8000` and needs a web server with HTTPS in front of it. With Caddy, this is all your `Caddyfile` needs:

```
example.com {
    reverse_proxy 127.0.0.1:8000
}
```

Without HTTPS, logging in and saving do not work in production mode, because the cookie is only sent over HTTPS. Voice recording, the live mirror and phone shaking also need HTTPS, unless you open the site on your own computer.

## Settings (.env)

| Name | What it does |
| --- | --- |
| `APP_ENV` | `production` turns on secure cookies and makes `SECRET_KEY` required |
| `SECRET_KEY` | A long random value. Never share it |
| `DATABASE_URL` | Leave empty for SQLite. For PostgreSQL use `postgresql+psycopg://...` and run `pip install "psycopg[binary]"` |
| `DATA_DIR` | Where photos and the database are kept. Leave empty for the `instance` folder |
| `TRUST_PROXY` | `1` behind Caddy or Nginx, otherwise `0` |
| `RATELIMIT_STORAGE_URI` | `memory://` with one worker. With more workers use Redis and run `pip install redis` |
| `GUEST_PHOTO_DAYS` | How many days until an unsaved photo is deleted |
| `WEB_WORKERS` | Number of workers in Docker, 1 by default |
| `DEVELOPER_NAME`, `DEVELOPER_URL` | The name in the footer. With a URL, the name becomes a link |
| `HOST`, `PORT` | The address `run.py` uses |

## Useful commands

```
flask --app wsgi init-db
flask --app wsgi cleanup
flask --app wsgi stats
flask --app wsgi reset-password name@example.com
pip install -r requirements-dev.txt
python -m pytest
```

`stats` shows how many gifts were opened, how many were made from another gift, and how many additions friends made to group gifts.

`cleanup` deletes expired gifts and unused photos. It also runs by itself when photos are uploaded, but a daily cron job is a good idea.

**Backup:** copy the `DATA_DIR` folder. It holds the photos, voice messages, profile photos and the SQLite database. Stop the app before you copy it.

## Project structure

```
bindu/            Flask app
  api.py          Uploads, saving, replies, reactions
  pages.py        Pages, gift links, QR codes
  group.py        Friends' additions, dates, calendar
  occasions.py    Festival dates. Eid dates are set for 2027, so update the MOON list every year
  language.py     Languages. The Bangla text is in static/js/bn.js
  accounts.py     Registration, login, profile, account
  badges.py       Profile badges and totals
  photos.py       Photo processing, background removal, cleanup
  database.py     Creates tables and updates older databases
  static/js/dotshow.js   Element animation (WebGL)
  static/js/elements.js  Drawings for the elements
  templates/_art.html    All illustrations (SVG)
tests/            Automated tests
run.py            Runs the site on your own computer
wsgi.py           Entry point for a server
```

Fonts: Baloo Da 2, Hind Siliguri and Galada (SIL Open Font License, with the licenses in `bindu/static/fonts`).
