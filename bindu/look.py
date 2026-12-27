import re
from datetime import date, timedelta

ELEMENTS = (
    ("Shapes", (("circle", "Dots"), ("heart", "Hearts"), ("star", "Stars"), ("square", "Squares"), ("diamond", "Diamonds"),
                ("hexagon", "Hexagons"), ("triangle", "Triangles"), ("ring", "Rings"), ("plus", "Plus signs"))),
    ("Nature", (("flower", "Flowers"), ("leaf", "Leaves"), ("butterfly", "Butterflies"), ("drop", "Drops"),
                ("snowflake", "Snowflakes"), ("moon", "Moons"), ("spark", "Sparkles"), ("flame", "Flames"),
                ("bubble", "Bubbles"))),
    ("Made by hand", (("kantha", "Kantha stitch"), ("alpona", "Alpona"), ("stitch", "Cross-stitch"), ("knit", "Knitting"),
                      ("bead", "Beads"), ("sequin", "Sequins"), ("button", "Buttons"), ("gem", "Gems"),
                      ("brick", "Bricks"))),
    ("Lines and words", (("letters", "Your words"), ("emoji", "Emoji"), ("note", "Music notes"), ("line", "Waves"),
                         ("hatch", "Pen strokes"))),
)
CHOICES = {
    "reveal": ("scan", "center", "random", "swirl", "rain", "write"),
    "shape": tuple(key for _, items in ELEMENTS for key, _ in items),
    "floaters": ("hearts", "stars", "petals", "snow", "none"),
    "colors": ("mono", "photo"),
    "tune": ("calm", "bright", "dreamy"),
    "cover": ("tap", "scratch", "candles", "puzzle", "question", "hold"),
    "font": ("baloo", "galada", "hind"),
}
RANGES = {
    "detail": (90, 240, 170),
    "seconds": (3, 15, 7),
    "brightness": (-50, 50, 0),
    "contrast": (-50, 50, 0),
}
SWITCHES = {"cutout": True, "shimmer": True, "beat": True, "music": False, "depth": True}
HEX = {"bg": "#0c0a14", "dot": "#ffffff", "accent": "#ff5f9b"}

WORDS = {"letters": (40, "LOVE YOU"), "emoji": (40, "❤️🌸✨"), "question": (80, "Will you be mine?"), "secret": (120, ""), "prize": (120, "")}
THEMES = (("Night", "#0c0a14 #ffffff #ff5f9b"), ("Print", "#f9e6eb #2b1650 #ff3d6e"), ("Marigold", "#ffd23f #c2185b #5b1fb5"),
          ("Sky", "#e3efff #1b3fa8 #ff5a36"), ("Sea", "#06202b #e8fbff #2fd0e0"), ("Lamp", "#1c1206 #fff0c9 #ffae2b"),
          ("Forest", "#0a1f16 #eaffef #6be38f"), ("Dusk", "#331039 #ffdcc8 #ff7d4d"))
INK_POINTS = 1500


def clean_ink(raw):
    strokes, total = [], 0
    for stroke in raw if isinstance(raw, list) else []:
        if not isinstance(stroke, list) or len(stroke) < 4 or len(stroke) % 2:
            continue
        if not all(isinstance(value, int) and not isinstance(value, bool) and 0 <= value <= 1000 for value in stroke):
            continue
        total += len(stroke) // 2
        if total > INK_POINTS:
            break
        strokes.append(stroke)
    return strokes


def clean_since(raw):
    try:
        when = date.fromisoformat(raw)
    except (TypeError, ValueError):
        return ""
    return when.isoformat() if date(1900, 1, 1) <= when <= date.today() + timedelta(days=1) else ""


def style_only(raw):
    look = clean_look(raw)
    for key, (_, default) in WORDS.items():
        if key != "emoji":
            look[key] = default
    look.update(ink=[], since="")
    return look


def clean_look(raw):
    raw = raw if isinstance(raw, dict) else {}
    look = {}
    for key, options in CHOICES.items():
        look[key] = raw.get(key) if raw.get(key) in options else options[0]
    for key, (low, high, default) in RANGES.items():
        value = raw.get(key, default)
        if isinstance(value, bool) or not isinstance(value, (int, float)) or value != value:
            value = default
        look[key] = round(min(high, max(low, value)))
    for key, default in SWITCHES.items():
        look[key] = raw[key] if isinstance(raw.get(key), bool) else default
    for key, default in HEX.items():
        value = raw.get(key)
        valid = isinstance(value, str) and re.fullmatch(r"#[0-9a-fA-F]{6}", value)
        look[key] = value.lower() if valid else default
    for key, (limit, default) in WORDS.items():
        value = raw.get(key)
        look[key] = " ".join(value.replace("\x00", "").split())[:limit] if isinstance(value, str) else default
    look.update(ink=clean_ink(raw.get("ink")), since=clean_since(raw.get("since")))
    return look
