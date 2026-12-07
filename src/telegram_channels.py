"""Collect recent posts from public Telegram channels via t.me/s/ web previews."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import html
import logging
import re

from src import config, sources
from src.http_client import request_bytes
from src.news import safe_url

LOGGER = logging.getLogger(__name__)

MAX_AGE_HOURS = 72
MAX_PER_CHANNEL = 3
MAX_TOTAL_POSTS = 36

_AD_PATTERNS = (
    "#تبلیغات",
    "#تبلیغ",
    "سفارش تبلیغ",
    "ثبت تبلیغ",
    "برای تبلیغ",
    "کد تخفیف",
    "تخفیف ویژه",
    "تضمین درآمد",
    "فروش ویژه",
    "پکیج آموزشی",
    "فیلترشکن",
    "خرید vpn",
    "خرید سرور",
    "کانال اصلی ما",
    "از اینجا خریدم",
    "خرید اکانت",
    "احراز هویت برای اکانت",
)


def _dedup_signature(text):
    """Build a normalized prefix fingerprint to drop duplicate or reposted messages."""
    cleaned = re.sub(r"https?://\S+", "", text or "")
    cleaned = re.sub(r"\W+", " ", cleaned).strip().casefold()
    return cleaned[:90]

_MSG_SPLIT_RE = re.compile(r'<div class="tgme_widget_message_wrap[^"]*">')
_POST_ID_RE = re.compile(r'data-post="([A-Za-z0-9_]+)/(\d+)"')
_TEXT_RE = re.compile(
    r'<div class="tgme_widget_message_text[^"]*"[^>]*>(.*?)</div>',
    re.DOTALL,
)
_DATETIME_RE = re.compile(r'<time[^>]+datetime="([^"]+)"')
_VIEWS_RE = re.compile(r'<span class="tgme_widget_message_views">([^<]+)</span>')
_PHOTO_BG_RE = re.compile(r"tgme_widget_message_photo_wrap[^>]+background-image:url\('([^']+)'\)")


def _strip_tags(raw_html):
    text = re.sub(r"<br\s*/?>", "\n", raw_html or "", flags=re.IGNORECASE)
    text = re.sub(r"<[^>]+>", "", text)
    text = html.unescape(text)
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.splitlines()]
    cleaned = "\n".join(line for line in lines if line)
    return cleaned.strip()


def is_ad_post(text):
    lowered = (text or "").casefold()
    if len(lowered) < 24:
        return True
    return any(marker in lowered for marker in _AD_PATTERNS)


def parse_channel_html(html_text, channel, now=None, max_age_hours=MAX_AGE_HOURS):
    """Extract recent non-ad posts from a t.me/s/<username> HTML page."""
    now = (now or datetime.now(timezone.utc)).astimezone(timezone.utc)
    cutoff = now - timedelta(hours=max_age_hours)
    username = channel["username"]

    blocks = _MSG_SPLIT_RE.split(html_text or "")[1:]
    posts = []
    for block in blocks:
        post_m = _POST_ID_RE.search(block)
        text_m = _TEXT_RE.search(block)
        time_m = _DATETIME_RE.search(block)
        if not post_m or not text_m or not time_m:
            continue

        post_channel, post_id = post_m.group(1), post_m.group(2)
        if post_channel.lower() != username.lower():
            continue

        try:
            published = datetime.fromisoformat(time_m.group(1).replace("Z", "+00:00"))
            if published.tzinfo is None:
                continue
        except ValueError:
            continue
        if not (cutoff <= published <= now + timedelta(minutes=10)):
            continue

        text = _strip_tags(text_m.group(1))
        if is_ad_post(text):
            continue

        excerpt = text if len(text) <= 520 else text[:519].rstrip() + "…"
        first_line = excerpt.splitlines()[0][:140]
        url = safe_url(f"https://t.me/{username}/{post_id}")
        if not url:
            continue

        views_m = _VIEWS_RE.search(block)
        photo_m = _PHOTO_BG_RE.search(block)
        image_url = safe_url(photo_m.group(1)) if photo_m else ""

        posts.append({
            "id": f"{username}-{post_id}",
            "username": username,
            "channel_name": channel.get("name") or username,
            "category": channel.get("category") or "general",
            "title": first_line,
            "text": excerpt,
            "url": url,
            "image_url": image_url,
            "views": views_m.group(1).strip() if views_m else "",
            "published_at": published.isoformat(),
        })

    posts.sort(key=lambda item: item["published_at"], reverse=True)
    deduped = []
    seen_sigs = set()
    for post in posts:
        sig = _dedup_signature(post["text"])
        if sig and sig in seen_sigs:
            continue
        if sig:
            seen_sigs.add(sig)
        deduped.append(post)
        if len(deduped) >= MAX_PER_CHANNEL:
            break
    return deduped


def _fetch_channel(channel, now, max_age_hours):
    url = f"https://t.me/s/{channel['username']}"
    try:
        raw = request_bytes(
            url,
            headers={"User-Agent": "Mozilla/5.0 (compatible; TelegramDailyBot/2.0)"},
            timeout=10,
            attempts=2,
        ).decode("utf-8", errors="ignore")
        return parse_channel_html(raw, channel, now=now, max_age_hours=max_age_hours)
    except Exception as exc:
        LOGGER.warning("Telegram preview @%s unavailable (%s)", channel["username"], type(exc).__name__)
        return []


def get_telegram_channels_data(now=None, max_age_hours=MAX_AGE_HOURS):
    """Collect recent non-ad posts across all enabled public Telegram channels."""
    now = now or datetime.now(config.LOCAL_TZ)
    channels = sources.load_telegram_channels()
    if not channels:
        return None

    all_posts = []
    with ThreadPoolExecutor(max_workers=6) as pool:
        futures = [pool.submit(_fetch_channel, ch, now, max_age_hours) for ch in channels]
        for fut in futures:
            all_posts.extend(fut.result())

    all_posts.sort(key=lambda item: item["published_at"], reverse=True)
    trimmed = []
    global_sigs = set()
    for post in all_posts:
        sig = _dedup_signature(post["text"])
        if sig and sig in global_sigs:
            continue
        if sig:
            global_sigs.add(sig)
        trimmed.append(post)
        if len(trimmed) >= MAX_TOTAL_POSTS:
            break
    if not trimmed:
        return None

    categories = list(dict.fromkeys(p["category"] for p in trimmed))
    return {
        "channels_checked": len(channels),
        "categories": categories,
        "items": trimmed,
    }
