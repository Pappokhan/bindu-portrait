from .models import Gift, Occasion

BADGES = (
    ("gift", "First gift", "Save your first gift", lambda facts: facts["gifts"] >= 1),
    ("send", "Regular", "Save 5 gifts", lambda facts: facts["gifts"] >= 5),
    ("photo", "Storyteller", "Use two or more photos in one gift", lambda facts: facts["story"]),
    ("friend", "Better together", "Approve something a friend added", lambda facts: facts["together"]),
    ("voice", "Your own voice", "Record a voice message", lambda facts: facts["voice"]),
    ("love", "Well loved", "Get a reply or reaction", lambda facts: facts["replies"] + facts["reactions"] >= 1),
    ("newyear", "Crowd pleaser", "Have 25 people open your gifts", lambda facts: facts["views"] >= 25),
    ("style", "Trendsetter", "Have someone use your design", lambda facts: facts["inspired"] >= 1),
    ("planner", "Never forgets", "Save a date to remember", lambda facts: facts["dates"] >= 1),
)


def collect(owner):
    gifts = Gift.query.filter_by(owner=owner).order_by(Gift.id.desc()).all()
    shapes = [gift.look.get("shape", "circle") for gift in gifts]
    facts = {
        "gifts": len(gifts),
        "views": sum(gift.views for gift in gifts),
        "replies": sum(len(gift.replies) for gift in gifts),
        "reactions": sum(item.total for gift in gifts for item in gift.reactions),
        "inspired": sum(gift.inspired for gift in gifts),
        "story": any(gift.more for gift in gifts),
        "together": any(gift.approved for gift in gifts),
        "voice": any(gift.voice for gift in gifts),
        "dates": Occasion.query.filter_by(owner=owner).count(),
        "favorite": max(shapes, key=shapes.count) if shapes else None,
    }
    badges = [{"art": art, "name": name, "how": how, "earned": bool(test(facts))} for art, name, how, test in BADGES]
    return gifts, facts, badges
