"""Load and validate user-editable reference sources from data/sources.json."""
import json
import logging
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

LOGGER = logging.getLogger(__name__)
SOURCES_PATH = Path(__file__).resolve().parents[1] / "data" / "sources.json"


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


def _read_sources(path=SOURCES_PATH):
    file_path = Path(path)
    if not file_path.is_file():
        return {}
    try:
        data = json.loads(file_path.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except Exception as exc:
        LOGGER.warning("Could not parse %s (%s)", file_path.name, type(exc).__name__)
        return {}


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
