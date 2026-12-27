from datetime import date, datetime, timedelta, timezone

from .models import Occasion

IDEAS = {
    "birthday": "Birthday", "love": "Love", "eid": "Eid", "boishakh": "Pohela Boishakh", "falgun": "Pohela Falgun",
    "newyear": "New Year", "mother": "For Ma", "father": "For Baba", "puja": "Durga Puja", "graduate": "Graduation",
    "friend": "Friendship", "wedding": "Wedding", "missyou": "Miss you", "sorry": "Sorry",
}
KINDS = {"birthday": "Birthday", "wedding": "Anniversary", "missyou": "Remembrance", "love": "Special day"}
FIXED = (("New Year's Day", "newyear", 1, 1), ("Valentine's Day", "love", 2, 14), ("Pohela Falgun", "falgun", 2, 14),
         ("Pohela Boishakh", "boishakh", 4, 14))
WEEKDAY = (("Mother's Day", "mother", 5, 2), ("Father's Day", "father", 6, 3), ("Friendship Day", "friend", 8, 1))
MOON = (("Eid-ul-Fitr", "eid", date(2027, 3, 10)), ("Eid-ul-Adha", "eid", date(2027, 5, 17)))


def today():
    return (datetime.now(timezone.utc) + timedelta(hours=6)).date()


def in_year(year, month, day):
    try:
        return date(year, month, day)
    except ValueError:
        return date(year, 2, 28)


def nth_sunday(year, month, number):
    first = date(year, month, 1)
    return first + timedelta(days=(6 - first.weekday()) % 7 + 7 * (number - 1))


def next_time(build):
    now = today()
    found = build(now.year)
    return found if found >= now else build(now.year + 1)


def next_personal(item):
    return next_time(lambda year: in_year(year, item.month, item.day))


def coming_up(owner):
    now = today()
    found = [{"name": name, "idea": idea, "date": next_time(lambda year, m=month, d=day: in_year(year, m, d))}
             for name, idea, month, day in FIXED]
    found += [{"name": name, "idea": idea, "date": next_time(lambda year, m=month, n=number: nth_sunday(year, m, n))}
              for name, idea, month, number in WEEKDAY]
    found += [{"name": name, "idea": idea, "date": when, "moon": True} for name, idea, when in MOON if when >= now]
    if owner:
        found += [{"id": item.id, "person": item.person, "name": KINDS[item.kind], "idea": item.kind,
                   "date": next_personal(item)} for item in Occasion.query.filter_by(owner=owner).all()]
    for item in found:
        item["days"] = (item["date"] - now).days
    return sorted(found, key=lambda item: (item["days"], "id" not in item))
