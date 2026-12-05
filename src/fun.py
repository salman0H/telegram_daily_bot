"""Optional fun & easter-egg collectors: SFW memes, XKCD comic, daily fact, safe jokes."""
from datetime import datetime
import logging
from urllib.parse import quote, urlencode
from src import config
from src.http_client import request_json
from src.news import safe_url
from src.writer import plain_field

LOGGER = logging.getLogger(__name__)
MEME_API_BASE = "https://meme-api.com/gimme"
API_LEAGUE_MEME_URL = "https://api.apileague.com/retrieve-random-meme"
XKCD_URL = "https://xkcd.com/info.0.json"
USELESS_FACT_URL = "https://uselessfacts.jsph.pl/api/v2/facts/today?language=en"
JOKE_API_URL = "https://v2.jokeapi.dev/joke/Programming,Misc?safe-mode&amount={amount}"
IMAGE_EXTENSIONS = (".jpg", ".jpeg", ".png", ".gif", ".webp")


def _is_image_url(url):
    clean = safe_url(url)
    if not clean:
        return False
    path = clean.split("?", 1)[0].lower()
    return path.endswith(IMAGE_EXTENSIONS)


def _fetch_apileague_memes(count):
    if not config.API_LEAGUE_KEY or count <= 0:
        return []
    memes, seen_urls = [], set()
    for _ in range(count):
        try:
            url = API_LEAGUE_MEME_URL + "?" + urlencode({
                "api-key": config.API_LEAGUE_KEY,
                "media-type": "image",
                "min-rating": 0.5,
            })
            item = request_json(url, timeout=8, attempts=1)
            if not isinstance(item, dict):
                continue
            image_url = safe_url(item.get("url", ""))
            if not image_url or not _is_image_url(image_url) or image_url in seen_urls:
                continue
            seen_urls.add(image_url)
            memes.append({
                "id": f"apileague-{len(memes) + 1}",
                "title": plain_field(item.get("description") or "Meme of the day", 180) or "Meme of the day",
                "image_url": image_url,
                "post_url": "",
                "subreddit": "",
                "author": "",
                "ups": None,
                "source": "API League",
                "source_url": "https://apileague.com",
            })
        except Exception as exc:
            LOGGER.warning("API League meme fallback unavailable (%s)", type(exc).__name__)
            break
    return memes


def get_memes(count=None, subreddits=None):
    """Fetch SFW, non-spoiler image memes from meme-api.com (with optional API League fallback)."""
    if not config.ENABLE_FUN:
        return []
    target = count if count is not None else config.FUN_MEME_COUNT
    if subreddits is not None:
        subs = subreddits
    else:
        from src import sources
        subs = sources.load_meme_subreddits(fallback=config.FUN_MEME_SUBREDDITS)
    if not subs:
        subs = ["ProgrammerHumor", "wholesomememes", "memes"]
    memes, seen_urls = [], set()
    fetch_batch = min(10, max(target * 2, 5))
    for sub in subs:
        if len(memes) >= target:
            break
        if not isinstance(sub, str) or not sub.replace("_", "").isalnum():
            continue
        try:
            url = f"{MEME_API_BASE}/{quote(sub, safe='')}/{fetch_batch}"
            payload = request_json(url, timeout=8, attempts=1)
            raw_list = payload.get("memes") if isinstance(payload, dict) else None
            if not isinstance(raw_list, list):
                continue
            for item in raw_list:
                if len(memes) >= target:
                    break
                if not isinstance(item, dict):
                    continue
                if item.get("nsfw") is not False or item.get("spoiler") is not False:
                    continue
                image_url = safe_url(item.get("url", ""))
                if not image_url or not _is_image_url(image_url) or image_url in seen_urls:
                    continue
                title = plain_field(item.get("title", ""), 180)
                if not title:
                    continue
                seen_urls.add(image_url)
                ups = item.get("ups")
                memes.append({
                    "id": f"reddit-{sub}-{len(memes) + 1}",
                    "title": title,
                    "image_url": image_url,
                    "post_url": safe_url(item.get("postLink", "")),
                    "subreddit": plain_field(item.get("subreddit") or sub, 60),
                    "author": plain_field(item.get("author", ""), 80),
                    "ups": ups if isinstance(ups, int) and not isinstance(ups, bool) and ups >= 0 else None,
                    "source": "meme-api.com (Reddit)",
                    "source_url": safe_url(item.get("postLink", "")) or "https://meme-api.com",
                })
        except Exception as exc:
            LOGGER.warning("Meme subreddit %s unavailable (%s)", sub, type(exc).__name__)
    if not memes and config.API_LEAGUE_KEY:
        memes = _fetch_apileague_memes(target)
    return memes


def get_xkcd():
    """Fetch the latest official XKCD comic (SFW, no key required)."""
    if not config.ENABLE_FUN:
        return None
    try:
        item = request_json(XKCD_URL, timeout=8, attempts=1)
        if not isinstance(item, dict):
            return None
        num = item.get("num")
        title = plain_field(item.get("safe_title") or item.get("title") or "", 180)
        image_url = safe_url(item.get("img", ""))
        alt = plain_field(item.get("alt", ""), 600)
        if not isinstance(num, int) or isinstance(num, bool) or num <= 0 or not title or not image_url:
            return None
        year = str(item.get("year", "")).strip()
        month = str(item.get("month", "")).strip().zfill(2)
        day = str(item.get("day", "")).strip().zfill(2)
        comic_date = f"{year}-{month}-{day}" if year.isdigit() and month.isdigit() and day.isdigit() else ""
        return {
            "num": num,
            "title": title,
            "image_url": image_url,
            "alt": alt,
            "date": comic_date,
            "source": "xkcd",
            "source_url": f"https://xkcd.com/{num}/",
        }
    except Exception as exc:
        LOGGER.warning("XKCD comic unavailable (%s)", type(exc).__name__)
        return None


def get_useless_fact():
    """Fetch today's short fun fact from uselessfacts.jsph.pl (no key required)."""
    if not config.ENABLE_FUN:
        return None
    try:
        item = request_json(USELESS_FACT_URL, timeout=8, attempts=1, headers={"Accept": "application/json"})
        if not isinstance(item, dict):
            return None
        text = plain_field(item.get("text", ""), 500)
        if not text:
            return None
        return {
            "id": plain_field(str(item.get("id", "")), 80),
            "text": text,
            "source": plain_field(item.get("source", ""), 120) or "Useless Facts",
            "source_url": safe_url(item.get("source_url", "")),
            "permalink": safe_url(item.get("permalink", "")),
        }
    except Exception as exc:
        LOGGER.warning("Useless fact unavailable (%s)", type(exc).__name__)
        return None


def get_jokes(amount=2):
    """Fetch clean programming/misc jokes from JokeAPI in safe-mode."""
    if not config.ENABLE_FUN or amount <= 0:
        return []
    try:
        payload = request_json(JOKE_API_URL.format(amount=min(amount, 5)), timeout=8, attempts=1)
        if not isinstance(payload, dict) or payload.get("error"):
            return []
        raw_jokes = payload.get("jokes") if isinstance(payload.get("jokes"), list) else [payload]
        jokes = []
        for item in raw_jokes:
            if not isinstance(item, dict) or item.get("safe") is not True:
                continue
            jtype = item.get("type")
            category = plain_field(item.get("category", ""), 60)
            jid = item.get("id")
            if jtype == "single":
                text = plain_field(item.get("joke", ""), 500)
                if text:
                    jokes.append({
                        "id": str(jid) if jid is not None else f"joke-{len(jokes) + 1}",
                        "type": "single",
                        "category": category,
                        "text": text,
                        "setup": "",
                        "delivery": "",
                        "source": "JokeAPI",
                    })
            elif jtype == "twopart":
                setup = plain_field(item.get("setup", ""), 300)
                delivery = plain_field(item.get("delivery", ""), 300)
                if setup and delivery:
                    jokes.append({
                        "id": str(jid) if jid is not None else f"joke-{len(jokes) + 1}",
                        "type": "twopart",
                        "category": category,
                        "text": f"{setup}\n{delivery}",
                        "setup": setup,
                        "delivery": delivery,
                        "source": "JokeAPI",
                    })
        return jokes
    except Exception as exc:
        LOGGER.warning("JokeAPI unavailable (%s)", type(exc).__name__)
        return []


def get_fun_data(now=None):
    """Collect all fun/easter-egg sources independently with fault isolation."""
    if not config.ENABLE_FUN:
        return None
    memes = get_memes()
    xkcd = get_xkcd()
    fact = get_useless_fact()
    jokes = get_jokes()
    if not memes and not xkcd and not fact and not jokes:
        return None
    return {
        "memes": memes,
        "xkcd": xkcd,
        "fact": fact,
        "jokes": jokes,
    }


def format_telegram_fun_card(fun_data, now=None):
    """Pick one daily visual fun item (alternating meme and XKCD) for Telegram."""
    if not fun_data:
        return None
    now = now or datetime.now(config.LOCAL_TZ)
    memes = fun_data.get("memes") or []
    xkcd = fun_data.get("xkcd")
    prefer_xkcd = (now.date().toordinal() % 2 == 1)
    if prefer_xkcd and xkcd:
        alt_line = f"\n{xkcd['alt']}" if xkcd.get("alt") else ""
        return {
            "text": (
                f"🎲 **زنگ تفریح · کمیک XKCD #{xkcd['num']}**\n\n"
                f"**{xkcd['title']}**{alt_line}\n\n"
                f"منبع: xkcd\n{xkcd['source_url']}"
            ),
            "image_url": xkcd["image_url"],
        }
    if memes:
        meme = memes[0]
        sub_label = f"r/{meme['subreddit']} · " if meme.get("subreddit") else ""
        link_line = f"\n{meme['post_url']}" if meme.get("post_url") else ""
        return {
            "text": (
                f"🎲 **زنگ تفریح · میم روز**\n\n"
                f"**{meme['title']}**\n\n"
                f"منبع: {sub_label}{meme['source']}{link_line}"
            ),
            "image_url": meme["image_url"],
        }
    if xkcd:
        alt_line = f"\n{xkcd['alt']}" if xkcd.get("alt") else ""
        return {
            "text": (
                f"🎲 **زنگ تفریح · کمیک XKCD #{xkcd['num']}**\n\n"
                f"**{xkcd['title']}**{alt_line}\n\n"
                f"منبع: xkcd\n{xkcd['source_url']}"
            ),
            "image_url": xkcd["image_url"],
        }
    return None


def get_telegram_card(now=None):
    """Fetch a single fun card for Telegram without fetching unused text-only easter eggs."""
    if not config.ENABLE_FUN:
        return None
    now = now or datetime.now(config.LOCAL_TZ)
    prefer_xkcd = (now.date().toordinal() % 2 == 1)
    if prefer_xkcd:
        xkcd = get_xkcd()
        if xkcd:
            return format_telegram_fun_card({"xkcd": xkcd, "memes": []}, now=now)
        memes = get_memes(count=1)
        return format_telegram_fun_card({"xkcd": None, "memes": memes}, now=now)
    memes = get_memes(count=1)
    if memes:
        return format_telegram_fun_card({"xkcd": None, "memes": memes}, now=now)
    xkcd = get_xkcd()
    return format_telegram_fun_card({"xkcd": xkcd, "memes": []}, now=now)
