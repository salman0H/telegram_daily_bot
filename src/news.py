"""Collect dated RSS entries; feed text is untrusted input, not instructions."""
import html
import logging
import re
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from urllib.parse import urlsplit, urlunsplit
from src import config, sources
from src.http_client import request_bytes, request_json

LOGGER = logging.getLogger(__name__)
_DEFAULT_FEEDS = {
    "جهان و جامعه": ("BBC", "https://feeds.bbci.co.uk/news/world/rss.xml"),
    "اقتصاد": ("BBC", "https://feeds.bbci.co.uk/news/business/rss.xml"),
    "فرهنگ و هنر": ("BBC", "https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml"),
    "علم و فناوری": ("BBC", "https://feeds.bbci.co.uk/news/technology/rss.xml"),
}
FEEDS = dict(_DEFAULT_FEEDS)


def _strip_html(text):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]*>", "", text or ""))).strip()


def safe_url(value):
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


_IMG_SRC_RE = re.compile(r'<img[^>]+src=["\']([^"\']+)["\']', re.IGNORECASE)
_CONTENT_NS = "http://purl.org/rss/1.0/modules/content/"


def _feed_image(entry):
    """Prefer declared image media, then thumbnails, enclosures, and embedded HTML <img> tags."""
    namespace = "http://search.yahoo.com/mrss/"
    content = [element for element in entry.findall(f".//{{{namespace}}}content")
               if element.get("medium", "").lower() == "image"
               or element.get("type", "").lower().startswith("image/")
               or re.search(r"\.(jpe?g|png|webp)(\?|$)", element.get("url", ""), re.IGNORECASE)]
    thumbnails = entry.findall(f".//{{{namespace}}}thumbnail")
    enclosures = [element for element in entry.findall("enclosure")
                  if element.get("type", "").lower().startswith("image/")
                  or re.search(r"\.(jpe?g|png|webp)(\?|$)", element.get("url", ""), re.IGNORECASE)]
    for group in (content, thumbnails, enclosures):
        def size(element):
            try:
                return int(element.get("width", "0")) * int(element.get("height", "0"))
            except ValueError:
                return 0
        for element in sorted(group, key=size, reverse=True):
            image = safe_url(element.get("url", ""))
            if image:
                return image

    # Fallback: inspect HTML inside <content:encoded> and <description> (common in Iranian RSS feeds)
    for raw_html in (entry.findtext(f"{{{_CONTENT_NS}}}encoded") or "", entry.findtext("description") or ""):
        for match in _IMG_SRC_RE.findall(raw_html):
            image = safe_url(html.unescape(match))
            if image and "pixel" not in image.lower() and "gravatar" not in image.lower():
                return image
    return ""


def interest_score(text):
    text = text.casefold()
    return sum(bool(re.search(r"(?<!\w)" + re.escape(term.strip().casefold()) + r"(?!\w)", text)) for term in config.NEWS_KEYWORDS if term.strip())


def _active_feed_specs():
    """Prefer data/sources.json unless FEEDS was explicitly overridden (e.g. in tests)."""
    if FEEDS != _DEFAULT_FEEDS:
        return [
            {"category": category, "source": spec[0], "url": spec[1], "lang": "en", "exclude_url_patterns": []}
            for category, spec in FEEDS.items()
        ]
    fallback = [
        {"category": category, "source": spec[0], "url": spec[1], "lang": "en", "exclude_url_patterns": []}
        for category, spec in _DEFAULT_FEEDS.items()
    ]
    return sources.load_news_feed_specs(fallback=fallback)


def _fetch_zoomit_items(spec, now, cutoff):
    """Fetch recent articles from Zoomit's public JSON API."""
    candidates = []
    try:
        payload = request_json(spec["url"], timeout=12, attempts=2)
        articles = payload.get("source") if isinstance(payload, dict) else None
        if not isinstance(articles, list):
            return []
        for art in articles:
            if not isinstance(art, dict):
                continue
            title = _strip_html(art.get("title") or "")[:240]
            slug = str(art.get("slug") or "").strip().lstrip("/")
            link = safe_url(f"https://www.zoomit.ir/{slug}/") if slug else ""
            raw_date = str(art.get("publishedDate") or art.get("createdDate") or "").strip()
            try:
                published = datetime.fromisoformat(raw_date.replace("Z", "+00:00"))
                if published.tzinfo is None:
                    published = published.replace(tzinfo=timezone.utc)
            except ValueError:
                continue
            if not title or not link or not cutoff <= published <= now + timedelta(minutes=10):
                continue
            summary = _strip_html(art.get("lead") or art.get("summary") or "")[:1200]
            cover = art.get("coverImageLink") or ""
            image_url = safe_url(cover) if isinstance(cover, str) else ""
            candidates.append((published, title, link, spec["source"], summary, image_url, spec.get("lang", "fa")))
    except Exception as exc:
        LOGGER.warning("JSON news feed %s unavailable (%s)", spec.get("source") or spec.get("id"), type(exc).__name__)
    return candidates


def get_diverse_news(now=None):
    now = now or datetime.now(timezone.utc)
    cutoff = now - timedelta(hours=config.NEWS_MAX_AGE_HOURS)
    news_data, seen_links, seen_titles = {}, set(), set()

    grouped_specs = {}
    for spec in _active_feed_specs():
        grouped_specs.setdefault(spec["category"], []).append(spec)

    json_feeds = {}
    if FEEDS == _DEFAULT_FEEDS:
        for spec in sources.load_json_news_feeds():
            json_feeds.setdefault(spec["category"], []).append(spec)

    all_categories = list(dict.fromkeys(list(grouped_specs.keys()) + list(json_feeds.keys())))
    for category in all_categories:
        candidates = []
        for spec in grouped_specs.get(category, []):
            source, url = spec["source"], spec["url"]
            lang = spec.get("lang", "en")
            excludes = spec.get("exclude_url_patterns") or []
            try:
                root = ET.fromstring(request_bytes(url))
                for entry in root.findall(".//item"):
                    title = _strip_html(entry.findtext("title"))[:240]
                    link = safe_url(entry.findtext("link") or "")
                    if not title or not link or any(pat in link for pat in excludes):
                        continue
                    try:
                        published = parsedate_to_datetime(entry.findtext("pubDate") or "")
                        if published.tzinfo is None:
                            continue
                    except (ValueError, TypeError, OverflowError):
                        continue
                    if not cutoff <= published <= now + timedelta(minutes=5):
                        continue
                    summary = _strip_html(entry.findtext("description"))[:1200]
                    candidates.append((published, title, link, source, summary, _feed_image(entry), lang))
            except Exception as exc:
                LOGGER.warning("News feed %s unavailable (%s)", category, type(exc).__name__)

        for jspec in json_feeds.get(category, []):
            if jspec.get("id") == "zoomit":
                candidates.extend(_fetch_zoomit_items(jspec, now, cutoff))

        items = []
        is_iran_cat = any(spec.get("lang") == "fa" for spec in grouped_specs.get(category, [])) or bool(json_feeds.get(category))
        if FEEDS == _DEFAULT_FEEDS:
            cat_limit = 12 if is_iran_cat else max(config.NEWS_PER_CATEGORY, 3)
        else:
            cat_limit = config.NEWS_PER_CATEGORY

        # Sort candidates (photo-backed + interest score + recency), then interleave per source for balanced coverage
        ranked = sorted(
            candidates,
            key=lambda item: (bool(item[5]), interest_score(item[1] + " " + item[4]), item[0]),
            reverse=True,
        )
        by_source = {}
        for row in ranked:
            by_source.setdefault(row[3], []).append(row)
        interleaved = []
        source_queues = list(by_source.values())
        while source_queues:
            next_queues = []
            for q in source_queues:
                interleaved.append(q.pop(0))
                if q:
                    next_queues.append(q)
            source_queues = next_queues

        for published, title, link, source, summary, image_url, lang in interleaved:
            title_key = title.casefold()
            if link in seen_links or title_key in seen_titles:
                continue
            seen_links.add(link)
            seen_titles.add(title_key)
            items.append({
                "title": title,
                "summary": summary,
                "link": link,
                "source": source,
                "lang": lang,
                "published_at": published.isoformat(),
                "image_url": image_url,
            })
            if len(items) == cat_limit:
                break
        if items:
            news_data[category] = items
    return news_data
