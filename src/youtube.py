"""Collect recent YouTube uploads via free Atom RSS feeds (zero API key)."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import logging
import re
import xml.etree.ElementTree as ET

from src import config, sources
from src.http_client import request_bytes
from src.news import safe_url

LOGGER = logging.getLogger(__name__)

ATOM_NS = "{http://www.w3.org/2005/Atom}"
YT_NS = "{http://www.youtube.com/xml/schemas/2015}"
MEDIA_NS = "{http://search.yahoo.com/mrss/}"

MAX_AGE_HOURS = 96
MAX_TOTAL_VIDEOS = 32
MAX_PER_CHANNEL = 3

_PERSIAN_CHAR_RE = re.compile(r"[\u0600-\u06FF]")
_PERSIAN_HANDLES = {
    "@jadimirmirani", "@geekingjadi", "@tabaghe16", "@pytopia", "@sharifizarchi",
    "@digiatoofficial", "@zoomittv", "@mobonewschannel", "@bpluspodcast",
    "@adamizadpodcast", "@mojtabashakoori", "@movarekhpodcast", "@eranshahr_project",
    "@biophilia2023", "@locomotivepodcast", "@locoteamstudio", "@cherrycommentary",
    "@filmbaz", "@baziya", "@ketabbaz", "@saman_english",
}


def _is_short_video(url, title, description):
    low_url = (url or "").casefold()
    if "/shorts/" in low_url:
        return True
    combined = f"{title} {description}".casefold()
    return "#shorts" in combined or "#short " in combined or combined.endswith("#short")


def _detect_lang(channel, title, description):
    handle = (channel.get("handle") or "").casefold()
    if handle in _PERSIAN_HANDLES:
        return "fa"
    if _PERSIAN_CHAR_RE.search(f"{title} {description}"):
        return "fa"
    return "en"


def _clean_text(text, limit=320):
    cleaned = re.sub(r"\s+", " ", str(text or "")).strip()
    if len(cleaned) <= limit:
        return cleaned
    return cleaned[: limit - 1].rstrip() + "…"


def _parse_iso(value):
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        dt = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
        return dt if dt.tzinfo is not None else None
    except ValueError:
        return None


def parse_channel_feed(xml_bytes, channel, now=None, max_age_hours=MAX_AGE_HOURS):
    """Parse a single YouTube Atom XML feed into normalized video dicts."""
    now = (now or datetime.now(timezone.utc)).astimezone(timezone.utc)
    cutoff = now - timedelta(hours=max_age_hours)
    today_cutoff = now - timedelta(hours=24)

    root = ET.fromstring(xml_bytes)
    videos = []
    for entry in root.findall(f"{ATOM_NS}entry"):
        video_id = (entry.findtext(f"{YT_NS}videoId") or "").strip()
        title = _clean_text(entry.findtext(f"{ATOM_NS}title"), 220)
        published = _parse_iso(entry.findtext(f"{ATOM_NS}published") or "")
        if not video_id or not title or not published:
            continue
        if not (cutoff <= published <= now + timedelta(minutes=10)):
            continue

        link_el = entry.find(f"{ATOM_NS}link")
        raw_link = (link_el.get("href") if link_el is not None else "") or f"https://www.youtube.com/watch?v={video_id}"
        url = safe_url(raw_link)
        if not url:
            continue

        group = entry.find(f"{MEDIA_NS}group")
        description = ""
        thumbnail = f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"
        views = 0
        if group is not None:
            description = _clean_text(group.findtext(f"{MEDIA_NS}description"), 340)
            thumb_el = group.find(f"{MEDIA_NS}thumbnail")
            if thumb_el is not None:
                cand = safe_url(thumb_el.get("url") or "")
                if cand:
                    thumbnail = cand
            comm = group.find(f"{MEDIA_NS}community")
            if comm is not None:
                stats = comm.find(f"{MEDIA_NS}statistics")
                if stats is not None:
                    try:
                        views = int(stats.get("views") or 0)
                    except ValueError:
                        views = 0

        # Skip YouTube Shorts / Reels — only include full videos
        if _is_short_video(url, title, description):
            continue

        videos.append({
            "id": video_id,
            "title": title,
            "description": description,
            "url": url,
            "thumbnail_url": thumbnail,
            "channel_name": channel.get("name") or channel.get("handle", "").lstrip("@"),
            "channel_handle": channel.get("handle") or "",
            "category": channel.get("category") or "general",
            "lang": _detect_lang(channel, title, description),
            "published_at": published.isoformat(),
            "is_new_today": published >= today_cutoff,
            "views": views,
        })
        if len(videos) >= MAX_PER_CHANNEL:
            break
    return videos


def _fetch_channel_videos(channel, now, max_age_hours):
    channel_id = channel.get("channel_id") or ""
    if not channel_id:
        return []
    url = f"https://www.youtube.com/feeds/videos.xml?channel_id={channel_id}"
    try:
        xml_bytes = request_bytes(url, timeout=10, attempts=2)
        return parse_channel_feed(xml_bytes, channel, now=now, max_age_hours=max_age_hours)
    except Exception as exc:
        LOGGER.warning("YouTube feed %s unavailable (%s)", channel.get("handle") or channel_id, type(exc).__name__)
        return []


def get_youtube_data(now=None, max_age_hours=MAX_AGE_HOURS):
    """Collect recent uploads across all enabled YouTube channels."""
    now = now or datetime.now(config.LOCAL_TZ)
    channels = [c for c in sources.load_youtube_channels(enabled_only=True) if c.get("channel_id")]
    if not channels:
        return None

    all_videos = []
    with ThreadPoolExecutor(max_workers=6) as pool:
        futures = [pool.submit(_fetch_channel_videos, ch, now, max_age_hours) for ch in channels]
        for fut in futures:
            all_videos.extend(fut.result())

    seen_ids = set()
    deduped = []
    for video in sorted(all_videos, key=lambda v: v["published_at"], reverse=True):
        if video["id"] in seen_ids:
            continue
        seen_ids.add(video["id"])
        deduped.append(video)
        if len(deduped) >= MAX_TOTAL_VIDEOS:
            break

    if not deduped:
        return None

    categories = list(dict.fromkeys(v["category"] for v in deduped))
    return {
        "channels_checked": len(channels),
        "new_today_count": sum(1 for v in deduped if v["is_new_today"]),
        "categories": categories,
        "items": deduped,
    }
