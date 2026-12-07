"""Personalized career & job radar matched against data/career_profile.json."""
import html
import logging
import re

from src import sources
from src.http_client import request_bytes
from src.news import safe_url

LOGGER = logging.getLogger(__name__)

_JOBINJA_CARD_SPLIT_RE = re.compile(r'<li[^>]+class="[^"]*o-listView__item[^"]*"[^>]*>')
_JOBINJA_TITLE_RE = re.compile(
    r'<a[^>]+class="[^"]*c-jobListView__titleLink[^"]*"[^>]+href="([^"]+)"[^>]*>(.*?)</a>',
    re.DOTALL,
)
_JOBINJA_META_RE = re.compile(
    r'<li[^>]+class="[^"]*c-jobListView__metaItem[^"]*"[^>]*>(.*?)</li>',
    re.DOTALL,
)


def _clean(text, limit=240):
    stripped = re.sub(r"<[^>]+>", " ", text or "")
    stripped = html.unescape(stripped)
    stripped = re.sub(r"\s+", " ", stripped).strip()
    return stripped[:limit]


def score_job(title, description, location, profile):
    """Score a job posting (0–100) and return (score, matched_skills) for the candidate profile."""
    scoring = profile.get("scoring") or {}
    must_any = [k.casefold() for k in scoring.get("must_match_any") or [] if isinstance(k, str)]
    bonus_kw = [k.casefold() for k in scoring.get("bonus_keywords") or [] if isinstance(k, str)]
    exclude_kw = [k.casefold() for k in scoring.get("exclude_keywords") or [] if isinstance(k, str)]
    core_skills = [k for k in profile.get("core_skills") or [] if isinstance(k, str)]
    secondary_skills = [k for k in profile.get("secondary_skills") or [] if isinstance(k, str)]

    haystack = f"{title} {description} {location}".casefold()
    title_low = (title or "").casefold()

    must_hits = [k for k in must_any if k in haystack]
    if not must_hits:
        return 0, []

    if any(ex in title_low for ex in exclude_kw) and not any(m in title_low for m in ("react", "frontend", "front-end", "فرانت")):
        return 0, []

    score = 45
    matched = []
    for skill in core_skills:
        if skill.casefold() in haystack:
            matched.append(skill)
            score += 7
    for skill in secondary_skills:
        if skill.casefold() in haystack and skill not in matched:
            matched.append(skill)
            score += 4
    for kw in bonus_kw:
        if kw in haystack:
            score += 5
            if kw in ("مشهد", "mashhad", "دورکاری", "remote") and kw not in [m.casefold() for m in matched]:
                matched.append(kw.title() if kw.isascii() else kw)

    return min(100, score), matched[:6]


def parse_jobinja_html(html_text, source_name="Jobinja"):
    """Parse server-side rendered job cards from a Jobinja search page."""
    jobs = []
    for card in _JOBINJA_CARD_SPLIT_RE.split(html_text or "")[1:]:
        title_m = _JOBINJA_TITLE_RE.search(card)
        if not title_m:
            continue
        url = safe_url(title_m.group(1).strip())
        title = _clean(title_m.group(2), 180)
        if not url or not title:
            continue
        metas = [_clean(m, 120) for m in _JOBINJA_META_RE.findall(card)]
        company = metas[0] if len(metas) > 0 else ""
        location = metas[1] if len(metas) > 1 else ""
        contract = metas[2] if len(metas) > 2 else ""
        jobs.append({
            "title": title,
            "company": company,
            "location": location,
            "summary": contract,
            "url": url,
            "source": source_name,
        })
    return jobs


def _scrape_jobinja_board(board):
    try:
        raw = request_bytes(
            board["url"],
            headers={"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36"},
            timeout=14,
            attempts=2,
        ).decode("utf-8", errors="ignore")
        return parse_jobinja_html(raw, source_name="Jobinja")
    except Exception as exc:
        LOGGER.warning("Job board %s unavailable (%s)", board.get("id") or "jobinja", type(exc).__name__)
        return []


def get_jobs_data(telegram_data=None):
    """Collect & score personalized job matches from Jobinja + Telegram job channels."""
    profile = sources.load_career_profile()
    if not profile:
        return None

    raw_jobs = []
    search_links = []
    for board in profile.get("job_boards") or []:
        if board.get("mode") == "scrape_html" and board.get("provider") == "jobinja":
            raw_jobs.extend(_scrape_jobinja_board(board))
        search_links.append({
            "id": board.get("id") or board.get("provider"),
            "name": board.get("name") or board.get("provider"),
            "provider": board.get("provider") or "generic",
            "url": board["url"],
        })

    # Reuse already-collected Telegram job channel posts (@hiringmashhad, @job_farsi)
    for post in (telegram_data or {}).get("items") or []:
        if post.get("category") != "jobs":
            continue
        raw_jobs.append({
            "title": post.get("title") or "فرصت شغلی تلگرام",
            "company": f"@{post.get('username', '')}",
            "location": "مشهد / دورکاری" if post.get("username") == "hiringmashhad" else "ایران / دورکاری",
            "summary": (post.get("text") or "")[:260],
            "url": post.get("url") or "",
            "source": f"Telegram (@{post.get('username', '')})",
        })

    scored = []
    seen_urls = set()
    for item in raw_jobs:
        url = safe_url(item.get("url") or "")
        if not url or url in seen_urls:
            continue
        seen_urls.add(url)
        score, matched = score_job(item.get("title", ""), item.get("summary", ""), item.get("location", ""), profile)
        if score <= 0:
            continue
        scored.append({
            "title": item["title"],
            "company": item.get("company") or "",
            "location": item.get("location") or "",
            "summary": item.get("summary") or "",
            "url": url,
            "source": item.get("source") or "Jobinja",
            "match_score": score,
            "matched_skills": matched,
        })

    scored.sort(key=lambda j: j["match_score"], reverse=True)
    candidate = profile.get("candidate") or {}
    return {
        "candidate_headline": candidate.get("headline") or "Frontend Developer | React & TypeScript",
        "preferred_locations": candidate.get("preferred_locations") or [],
        "jobs": scored[:18],
        "search_links": search_links,
    }
