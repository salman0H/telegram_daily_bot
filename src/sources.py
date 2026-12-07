"""Load and validate user-editable reference sources from data/ JSON files."""
import json
import logging
import re
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

LOGGER = logging.getLogger(__name__)
DATA_DIR = Path(__file__).resolve().parents[1] / "data"
SOURCES_PATH = DATA_DIR / "sources.json"
YOUTUBE_CHANNELS_PATH = DATA_DIR / "youtube_channels.json"
CAREER_PROFILE_PATH = DATA_DIR / "career_profile.json"

_TG_USERNAME_RE = re.compile(r"^[A-Za-z][A-Za-z0-9_]{3,31}$")
_YT_CHANNEL_ID_RE = re.compile(r"^UC[A-Za-z0-9_-]{22}$")


def _safe_http_url(value):
    if not isinstance(value, str):
        return ""
    try:
        parts = urlsplit(value.strip())
        if parts.scheme not in {"https", "http"} or not parts.hostname or parts.username or parts.password:
            return ""
        if any(char.isspace() or ord(char) < 32 for char in value):
            return ""
        return urlunsplit((parts.scheme, parts.netloc, parts.path, parts.query, ""))
    except ValueError:
        return ""


def _read_json_dict(path):
    file_path = Path(path)
    if not file_path.is_file():
        return {}
    try:
        data = json.loads(file_path.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except Exception as exc:
        LOGGER.warning("Could not parse %s (%s)", file_path.name, type(exc).__name__)
        return {}


def _read_sources(path=SOURCES_PATH):
    return _read_json_dict(path)


def load_news_feeds(path=SOURCES_PATH, fallback=None):
    """Return {category: [(source, url), ...]} for all enabled valid RSS feeds."""
    data = _read_sources(path)
    raw = data.get("news_feeds")
    if not isinstance(raw, list):
        return fallback or {}
    grouped = {}
    for entry in raw:
        if not isinstance(entry, dict) or entry.get("enabled", True) is False:
            continue
        category = str(entry.get("category") or "").strip()
        source = str(entry.get("source") or "").strip()
        url = _safe_http_url(entry.get("url") or "")
        if not category or not source or not url:
            continue
        grouped.setdefault(category, []).append((source, url))
    return grouped or (fallback or {})


def load_news_feed_specs(path=SOURCES_PATH, fallback=None):
    """Return list of enabled valid RSS feed specs with lang and URL exclusion filters."""
    data = _read_sources(path)
    raw = data.get("news_feeds")
    if not isinstance(raw, list):
        return fallback or []
    specs = []
    for entry in raw:
        if not isinstance(entry, dict) or entry.get("enabled", True) is False:
            continue
        category = str(entry.get("category") or "").strip()
        source = str(entry.get("source") or "").strip()
        url = _safe_http_url(entry.get("url") or "")
        if not category or not source or not url:
            continue
        lang = str(entry.get("lang") or "en").strip().lower()
        if lang not in {"en", "fa"}:
            lang = "en"
        raw_excludes = entry.get("exclude_url_patterns")
        excludes = [
            str(pat).strip()
            for pat in (raw_excludes if isinstance(raw_excludes, list) else [])
            if isinstance(pat, str) and pat.strip()
        ]
        specs.append({
            "category": category,
            "source": source,
            "url": url,
            "lang": lang,
            "exclude_url_patterns": excludes,
        })
    return specs or (fallback or [])


def load_json_news_feeds(path=SOURCES_PATH, fallback=None):
    """Return list of enabled valid JSON API news feed specs (e.g. Zoomit)."""
    data = _read_sources(path)
    raw = data.get("json_news_feeds")
    if not isinstance(raw, list):
        return fallback or []
    specs = []
    for entry in raw:
        if not isinstance(entry, dict) or entry.get("enabled", True) is False:
            continue
        feed_id = str(entry.get("id") or "").strip()
        category = str(entry.get("category") or "").strip()
        source = str(entry.get("source") or "").strip()
        url = _safe_http_url(entry.get("url") or "")
        if not feed_id or not category or not source or not url:
            continue
        specs.append({
            "id": feed_id,
            "category": category,
            "source": source,
            "url": url,
            "lang": str(entry.get("lang") or "fa").strip().lower(),
        })
    return specs or (fallback or [])


def load_telegram_channels(path=SOURCES_PATH, fallback=None):
    """Return list of enabled valid public Telegram channel specs."""
    data = _read_sources(path)
    raw = data.get("telegram_channels")
    if not isinstance(raw, list):
        return fallback or []
    channels = []
    seen = set()
    for entry in raw:
        if not isinstance(entry, dict) or entry.get("enabled", True) is False:
            continue
        username = str(entry.get("username") or "").strip().lstrip("@")
        if not _TG_USERNAME_RE.fullmatch(username):
            continue
        key = username.lower()
        if key in seen:
            continue
        seen.add(key)
        channels.append({
            "username": username,
            "name": str(entry.get("name") or username).strip(),
            "category": str(entry.get("category") or "general").strip(),
        })
    return channels or (fallback or [])


def load_youtube_channels(path=YOUTUBE_CHANNELS_PATH, enabled_only=True, fallback=None):
    """Return list of YouTube channel specs from data/youtube_channels.json."""
    data = _read_json_dict(path)
    raw = data.get("channels")
    if not isinstance(raw, list):
        return fallback or []
    channels = []
    seen = set()
    for entry in raw:
        if not isinstance(entry, dict):
            continue
        is_enabled = bool(entry.get("enabled", False))
        if enabled_only and not is_enabled:
            continue
        handle = str(entry.get("handle") or "").strip()
        channel_id = str(entry.get("channel_id") or "").strip()
        if channel_id and not _YT_CHANNEL_ID_RE.fullmatch(channel_id):
            channel_id = ""
        if not handle and not channel_id:
            continue
        key = (handle or channel_id).lower()
        if key in seen:
            continue
        seen.add(key)
        channels.append({
            "handle": handle,
            "name": str(entry.get("name") or handle.lstrip("@") or channel_id).strip(),
            "channel_id": channel_id,
            "category": str(entry.get("category") or "general").strip(),
            "enabled": is_enabled,
        })
    return channels or (fallback or [])


def load_career_profile(path=CAREER_PROFILE_PATH, fallback=None):
    """Return validated career profile and job board specs from data/career_profile.json."""
    data = _read_json_dict(path)
    if not data:
        return fallback or {}
    boards = []
    for entry in data.get("job_boards") or []:
        if not isinstance(entry, dict) or entry.get("enabled", True) is False:
            continue
        url = _safe_http_url(entry.get("url") or "")
        if not url:
            continue
        boards.append({
            "id": str(entry.get("id") or "").strip(),
            "name": str(entry.get("name") or "").strip(),
            "provider": str(entry.get("provider") or "generic").strip(),
            "mode": str(entry.get("mode") or "search_link").strip(),
            "url": url,
        })
    return {
        "candidate": data.get("candidate") if isinstance(data.get("candidate"), dict) else {},
        "target_roles": [str(x).strip() for x in (data.get("target_roles") or []) if isinstance(x, str) and x.strip()],
        "core_skills": [str(x).strip() for x in (data.get("core_skills") or []) if isinstance(x, str) and x.strip()],
        "secondary_skills": [str(x).strip() for x in (data.get("secondary_skills") or []) if isinstance(x, str) and x.strip()],
        "scoring": data.get("scoring") if isinstance(data.get("scoring"), dict) else {},
        "job_boards": boards,
    }


def load_knowledge_docs(path=SOURCES_PATH, fallback=None):
    """Return list of enabled Google Docs source specs."""
    data = _read_sources(path)
    raw = data.get("knowledge_docs")
    if not isinstance(raw, list):
        return fallback or []
    docs = []
    for entry in raw:
        if not isinstance(entry, dict) or entry.get("enabled", True) is False:
            continue
        doc_id = str(entry.get("doc_id") or "").strip()
        domain = str(entry.get("domain") or "").strip()
        pattern = str(entry.get("pattern") or "").strip()
        if not doc_id or not domain or not pattern:
            continue
        docs.append({
            "id": str(entry.get("id") or domain).strip(),
            "domain": domain,
            "source": str(entry.get("source") or f"{domain} (Google Docs)").strip(),
            "doc_id": doc_id,
            "pattern": pattern,
            "default_action": str(entry.get("default_action") or "نکتهٔ کلیدی امروز را مرور کن.").strip(),
        })
    return docs or (fallback or [])


def load_meme_subreddits(path=SOURCES_PATH, fallback=None):
    """Return list of valid alphanumeric subreddit names from data/sources.json."""
    data = _read_sources(path)
    raw = data.get("meme_subreddits")
    if not isinstance(raw, list):
        return fallback or []
    subs = [
        sub.strip()
        for sub in raw
        if isinstance(sub, str) and sub.strip() and sub.strip().replace("_", "").isalnum()
    ]
    return subs or (fallback or [])
