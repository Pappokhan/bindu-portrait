import json
from pathlib import Path

from flask import has_request_context, request

LANGUAGES = {"en": "English", "bn": "বাংলা"}
SOURCE = Path(__file__).parent / "static" / "js" / "bn.js"
BANGLA = json.loads(SOURCE.read_text(encoding="utf-8").split("=", 1)[1].strip().rstrip(";"))


def current_language():
    if not has_request_context():
        return "en"
    chosen = request.cookies.get("language")
    if chosen in LANGUAGES:
        return chosen
    return request.accept_languages.best_match(LANGUAGES, default="en")


def translate(message, **values):
    if current_language() == "bn":
        message = BANGLA.get(message, message)
    for name, value in values.items():
        message = message.replace("{" + name + "}", str(value))
    return message
