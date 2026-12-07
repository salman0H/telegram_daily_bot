"""Optional, no-key Iranian APIs discovered through the supplied resource lists."""
from datetime import datetime, timedelta
import logging
from urllib.parse import urlencode
from src import config
from src.http_client import request_json
from src.persian import local_stamp
from src.news import safe_url
from src.writer import plain_field, explain_hafez

LOGGER = logging.getLogger(__name__)


def get_calendar_data(now=None):
    """Return structured local Jalali/Gregorian date and optional holiday events."""
    if not config.ENABLE_PERSIAN_CALENDAR:
        return None
    now = (now or datetime.now(config.LOCAL_TZ)).astimezone(config.LOCAL_TZ)
    stamp = local_stamp(now)
    jalali_date = stamp.split(" · ")[0]
    base = {
        "date_gregorian": now.date().isoformat(),
        "date_jalali": jalali_date,
        "local_stamp": stamp,
        "timezone": config.TIMEZONE,
        "is_holiday": None,
        "events": [],
        "available": False,
        "source": "holidayapi.ir (داده‌های time.ir)",
        "source_url": "https://holidayapi.ir",
    }
    try:
        url = f"https://holidayapi.ir/gregorian/{now.year}/{now.month}/{now.day}"
        data = request_json(url, timeout=8, attempts=1)
        if not isinstance(data, dict) or not isinstance(data.get("is_holiday"), bool) or not isinstance(data.get("events"), list):
            raise ValueError("Invalid calendar response")
        events, seen = [], set()
        for event in data["events"]:
            if not isinstance(event, dict):
                continue
            description = plain_field(event.get("description", ""), 240)
            if description and description not in seen:
                events.append(description)
                seen.add(description)
            if len(events) == 4:
                break
        base["is_holiday"] = data["is_holiday"]
        base["events"] = events
        base["available"] = True
        return base
    except Exception as exc:
        LOGGER.warning("Calendar events unavailable (%s)", type(exc).__name__)
        return base


def format_calendar_card(calendar_data):
    """Format structured calendar data into a Telegram card."""
    if not calendar_data:
        return None
    heading = f"📅 **تقویم امروز**\n{calendar_data['local_stamp']} ({calendar_data['timezone']})"
    if not calendar_data.get("available"):
        return {"text": f"{heading}\n\nاطلاعات مناسبت و تعطیلی در دسترس نیست.", "image_url": ""}
    status = "تعطیل طبق منبع" if calendar_data["is_holiday"] else "تعطیلی در منبع ثبت نشده"
    events = [f"▫️ {item}" for item in calendar_data["events"]]
    details = "\n".join(events) if events else "مناسبتی در پاسخ منبع ثبت نشده است."
    return {
        "text": f"{heading}\n\n{status}\n{details}\n\nمنبع: {calendar_data['source']}\n{calendar_data['source_url']}",
        "image_url": "",
    }


def get_calendar_card(now=None):
    return format_calendar_card(get_calendar_data(now))


def get_calendar_window(now=None, days=7):
    """Return today's calendar data plus a multi-day rolling lookup keyed by YYYY-MM-DD."""
    if not config.ENABLE_PERSIAN_CALENDAR:
        return None
    base_now = (now or datetime.now(config.LOCAL_TZ)).astimezone(config.LOCAL_TZ)
    today_data = get_calendar_data(base_now)
    if not today_data:
        return None
    window = {
        today_data["date_gregorian"]: {
            "date_gregorian": today_data["date_gregorian"],
            "date_jalali": today_data["date_jalali"],
            "is_holiday": today_data["is_holiday"],
            "events": today_data["events"],
            "available": today_data["available"],
        }
    }
    for offset in range(1, max(1, min(days, 10))):
        target = base_now + timedelta(days=offset)
        entry = get_calendar_data(target)
        if entry:
            window[entry["date_gregorian"]] = {
                "date_gregorian": entry["date_gregorian"],
                "date_jalali": entry["date_jalali"],
                "is_holiday": entry["is_holiday"],
                "events": entry["events"],
                "available": entry["available"],
            }
    return {**today_data, "days": window}


def daily_hafez_path(now=None):
    """A shuffled 495-day cycle, determined solely by the configured local day."""
    day = (now or datetime.now(config.LOCAL_TZ)).astimezone(config.LOCAL_TZ).date()
    # 137 is coprime to Ganjoor's 495 ghazals: no repeats within a full cycle.
    number = (day.toordinal() * 137 + 41) % 495 + 1
    return f"/hafez/ghazal/sh{number}"


def get_poetry_data(now=None):
    """Return structured daily Hafez ghazal data without invoking Groq."""
    if not config.ENABLE_PERSIAN_POETRY:
        return None
    now = (now or datetime.now(config.LOCAL_TZ)).astimezone(config.LOCAL_TZ)
    expected_path = daily_hafez_path(now)
    try:
        page = request_json("https://api.ganjoor.net/api/ganjoor/page?" + urlencode({"url": expected_path}),
                            timeout=8, attempts=1)
        data = page.get("poem") if isinstance(page, dict) else None
        if not isinstance(data, dict):
            raise ValueError("Invalid poetry response")
        title = plain_field(data.get("fullTitle", ""), 180)
        path = data.get("fullUrl", "")
        if path != expected_path:
            raise ValueError("Unexpected daily ghazal")
        source_url = safe_url("https://ganjoor.net" + path)
        raw_text = data.get("plainText")
        if not source_url or not isinstance(raw_text, str) or not title.startswith("حافظ"):
            raise ValueError("Missing Hafez attribution")
        lines = [line.strip() for line in raw_text.splitlines() if line.strip()]
        if not 2 <= len(lines) <= 100 or len(lines) % 2 or any(len(line) > 240 for line in lines):
            raise ValueError("Incomplete or oversized ghazal")
        couplets = [
            [plain_field(lines[index], 240), plain_field(lines[index + 1], 240)]
            for index in range(0, len(lines), 2)
        ]
        verse = "\n\n".join("\n".join(pair) for pair in couplets)
        if len(verse) > 12000:
            raise ValueError("Ghazal exceeds report size budget")
        return {
            "title": title,
            "path": path,
            "local_date": local_stamp(now).split(" · ")[0],
            "couplets": couplets,
            "verse": verse,
            "source_summary": data.get("poemSummary", "") or "",
            "source": "گنجور",
            "source_url": source_url,
        }
    except Exception as exc:
        LOGGER.warning("Daily Hafez fal unavailable (%s)", type(exc).__name__)
        return None


def format_poetry_card(poetry_data):
    """Format structured Hafez poetry data into a Telegram card with explanation."""
    if not poetry_data:
        return None
    explanation, explanation_label = explain_hafez(
        poetry_data["title"], poetry_data["verse"], poetry_data.get("source_summary", "")
    )
    return {
        "text": (
            f"📜 **فال حافظ روزانه**\n{poetry_data['local_date']}\n\n"
            f"نیت کنید و غزل امروز را بخوانید.\n\n**{poetry_data['title']}**\n\n❝\n{poetry_data['verse']}\n❞\n\n"
            f"✦ **توضیح و برداشت از غزل**\n{explanation}\n\n{explanation_label}\n"
            f"آیینی ادبی برای تأمل و دل‌گرمی\nمنبع: {poetry_data['source']}\n{poetry_data['source_url']}"
        ),
        "image_url": "",
    }


def get_poetry_card(now=None):
    """Daily shared Hafez fal: original full ghazal, without invented predictions."""
    return format_poetry_card(get_poetry_data(now))
