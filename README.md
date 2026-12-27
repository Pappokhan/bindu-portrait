# Bindu

Photo theke heart, bead, brick, nijer lekha ba emoji diye banano moving portrait. Link pathale portrait ta tader samne nije nije toiri hoy.

## Ki ki ache

- 32 ta element: 9 ta shape, 9 ta nature (pata, projapoti, tusharkona, chad), 9 ta haater kaj (nokshi kantha, alpona, ul bona, chumki, botam), 5 ta rekha ar shobdo
- Nijer aanka 14 ta occasion illustration, halftone design
- 5 ta porjonto photo, ekta theke arekta-te morph hoy
- 14 ta occasion ready design, ar "Surprise me"
- Voice message (1 minute), 3 ta melody
- 6 rokom cover: button, scratch card, candle (phu diyeo nebhe), photo puzzle, yes/no question, heart-e angul rakha
- 3D portrait: phone kaat korle ba mouse noraile ghore
- Phu dile portrait ure jay, abar fire ashe
- Live mirror (`/mirror`): camera chalu korle nijeke heart, puti ba iit diye live dekha jay, oi photo diye gift-o banano jay
- "Play" button: party mode, drop (phone jhakale-o hoy), blow, ar 20 second-er "Catch the hearts" khela
- Khelar prize: 15 point pele tomar lekha gopon message khole
- Reaction: ek tap-e 5 ta emoji, tumi My gifts ar profile-e dekhbe
- Lukano message, haater lekha ba shoi, ar koto din ekshathe tar live counter
- Passcode, hint, opening date, expiry, reply, QR code
- Bondhura mile gift: invite link diye onnora photo ar wish dey, tumi approve koro
- "Make one back": gift peye ek click-e same design-e nijer gift
- Pura site Bangla ar English-e
- Dates: jonmodin save, phone calendar-e bochor bochor reminder
- Slow phone-e nije nije halka mode, upload-er age photo choto kora
- Photo byabohar-er onumoti, ar guest-der "Erase everything"
- Video, picture ar QR shoho print poster
- Registration, login, profile page, profile edit (photo, naam, bio, email, card-er element ar rong), 9 ta badge, password change, account delete

## Purono version theke update

Purono folder-er `instance` folder ta notun folder-e copy koro. Database nijei update hobe. Production-e `flask --app wsgi init-db` ekbar chalao (Docker nijei chalay).

## Windows-e chalano

Python 3.11 ba tar porer version lagbe.

**Shohoj upay:** `start.bat` double click koro. Prothombar package install hobe, tarpor browser khulbe.

**PyCharm:**

1. Ei folder ta project hishebe kholo.
2. Terminal-e `pip install -r requirements.txt` chalao.
3. `run.py` Run koro. Site khulbe http://127.0.0.1:5000 thikanay.

Prothom photo-r shomoy background remove-er 168 MB model ekbar download hoy. Age theke namate chaile:

```
flask --app wsgi download-model
```

## Linux ba Mac

```
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python run.py
```

## Online-e deya

`127.0.0.1` link sudhu nijer computer-e khole. Onnoke gift pathate hole site ta server-e deploy korte hobe. Docker thaka ekta server (kompokkhe 2 GB RAM) lagbe.

```
cp .env.example .env
python3 -c "import secrets; print(secrets.token_hex(32))"
docker compose up -d --build
```

Dui nombor command-er output ta `.env`-er `SECRET_KEY`-te boshao, tarpor tin nombor ta chalao.

App ta `127.0.0.1:8000`-e chole. Samne HTTPS shoho ekta web server lagbe. Caddy use korle `Caddyfile`-e etuku-i jothesto:

```
example.com {
    reverse_proxy 127.0.0.1:8000
}
```

HTTPS chara production mode-e login ba save kaj korbe na, karon cookie sudhu HTTPS-e jay. Voice record, live mirror ar phone jhakano-o HTTPS ba nijer computer-ei kaj kore.

## Settings (.env)

| Naam | Kaj |
| --- | --- |
| `APP_ENV` | `production` dile secure cookie ar `SECRET_KEY` badhyotamulok |
| `SECRET_KEY` | Lomba random lekha. Kauke dekhabe na |
| `DATABASE_URL` | Khali rakhle SQLite. PostgreSQL-er jonno `postgresql+psycopg://...`, shathe `pip install "psycopg[binary]"` |
| `DATA_DIR` | Photo ar database kothay thakbe. Khali rakhle `instance` folder |
| `TRUST_PROXY` | Caddy ba Nginx-er pichone thakle `1`, na hole `0` |
| `RATELIMIT_STORAGE_URI` | Ek worker-e `memory://`. Beshi worker hole Redis, shathe `pip install redis` |
| `GUEST_PHOTO_DAYS` | Save na kora photo koto din por muche jabe |
| `WEB_WORKERS` | Docker-e worker shongkha, default 1 |
| `DEVELOPER_NAME`, `DEVELOPER_URL` | Footer-er naam. URL dile naam ta link hobe |
| `HOST`, `PORT` | `run.py`-er thikana |

## Dorkari command

```
flask --app wsgi init-db
flask --app wsgi cleanup
flask --app wsgi stats
flask --app wsgi reset-password name@example.com
pip install -r requirements-dev.txt
python -m pytest
```

`stats` dekhay koyta gift khola hoyeche, koyta onno gift dekhe banano hoyeche ar koyjon group-e jog diyeche.

`cleanup` expired gift ar obyabohrito photo muche dey. Photo upload hole eta nije nijeo chole, tobe roj ekbar cron-e deya bhalo.

**Backup:** `DATA_DIR` folder-er copy rakhlei photo ar SQLite database duitai thake. Voice message ar profile photo-o ekhane thake. Copy korar age app bondho koro.

## Folder

```
bindu/            Flask app
  api.py          Upload, save, reply
  pages.py        Page, gift link, QR
  group.py        Bondhuder additions, dates, calendar
  occasions.py    Utshob-er tarikh. Eid-er tarikh 2027-er jonno deya, proti bochor MOON list update koro
  language.py     Bhasha. Bangla lekha gulo static/js/bn.js-e
  accounts.py     Registration, login, profile, account
  photos.py       Photo processing, background remove, cleanup
  database.py     Table toiri ar purono database update
  static/js/dotshow.js   Element animation (WebGL)
  static/js/elements.js  Notun element gulor drawing
  templates/_art.html    Shob illustration (SVG)
tests/            Automated test
run.py            Nijer computer-e chalanor file
wsgi.py           Server-er file
```

Font: Baloo Da 2, Hind Siliguri, Galada (SIL Open Font License, `bindu/static/fonts`-e license ache).
