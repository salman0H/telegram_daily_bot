"""Developer Desk collector: fast-rising GitHub repos + Hugging Face models & daily papers."""
from datetime import datetime, timedelta, timezone
import logging
import os
from urllib.parse import urlencode

from src import config
from src.http_client import request_json
from src.news import safe_url

LOGGER = logging.getLogger(__name__)


def _github_headers():
    headers = {"Accept": "application/vnd.github+json"}
    token = os.getenv("GITHUB_TOKEN", "").strip()
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


def get_github_trending_repos(now=None, limit=8):
    """Fetch fast-rising GitHub repositories created in the last 14 days."""
    now = (now or datetime.now(timezone.utc)).astimezone(timezone.utc)
    since_date = (now - timedelta(days=14)).date().isoformat()
    query = urlencode({
        "q": f"created:>{since_date} stars:>50",
        "sort": "stars",
        "order": "desc",
        "per_page": min(limit, 15),
    })
    url = f"https://api.github.com/search/repositories?{query}"
    try:
        payload = request_json(url, headers=_github_headers(), timeout=12, attempts=2)
        items = payload.get("items") if isinstance(payload, dict) else None
        if not isinstance(items, list):
            return []
        repos = []
        for repo in items:
            if not isinstance(repo, dict):
                continue
            repo_url = safe_url(repo.get("html_url") or "")
            full_name = str(repo.get("full_name") or "").strip()
            if not repo_url or not full_name:
                continue
            repos.append({
                "name": str(repo.get("name") or full_name.split("/")[-1]).strip()[:120],
                "full_name": full_name[:160],
                "description": str(repo.get("description") or "").strip()[:300],
                "url": repo_url,
                "stars": int(repo.get("stargazers_count") or 0),
                "language": str(repo.get("language") or "").strip()[:40],
                "topics": [str(t)[:40] for t in (repo.get("topics") or [])[:5] if isinstance(t, str)],
                "created_at": str(repo.get("created_at") or ""),
            })
            if len(repos) >= limit:
                break
        return repos
    except Exception as exc:
        LOGGER.warning("GitHub trending repos unavailable (%s)", type(exc).__name__)
        return []


def get_hf_trending_models(limit=6):
    """Fetch trending Hugging Face models from the free public API."""
    url = f"https://huggingface.co/api/models?sort=trendingScore&limit={min(limit, 12)}"
    try:
        data = request_json(url, timeout=12, attempts=2)
        if not isinstance(data, list):
            return []
        models = []
        for entry in data:
            if not isinstance(entry, dict):
                continue
            model_id = str(entry.get("id") or "").strip()
            model_url = safe_url(f"https://huggingface.co/{model_id}") if model_id else ""
            if not model_id or not model_url:
                continue
            models.append({
                "id": model_id[:160],
                "pipeline_tag": str(entry.get("pipeline_tag") or "").strip()[:60],
                "likes": int(entry.get("likes") or 0),
                "downloads": int(entry.get("downloads") or 0),
                "url": model_url,
            })
            if len(models) >= limit:
                break
        return models
    except Exception as exc:
        LOGGER.warning("Hugging Face models unavailable (%s)", type(exc).__name__)
        return []


def get_hf_daily_papers(limit=6):
    """Fetch curated Hugging Face Daily Papers from the free public API."""
    url = f"https://huggingface.co/api/daily_papers?limit={min(limit, 12)}"
    try:
        data = request_json(url, timeout=12, attempts=2)
        if not isinstance(data, list):
            return []
        papers = []
        for entry in data:
            if not isinstance(entry, dict):
                continue
            paper = entry.get("paper") if isinstance(entry.get("paper"), dict) else entry
            paper_id = str(paper.get("id") or "").strip()
            title = str(entry.get("title") or paper.get("title") or "").strip()[:240]
            paper_url = safe_url(f"https://huggingface.co/papers/{paper_id}") if paper_id else ""
            if not title or not paper_url:
                continue
            summary = str(paper.get("summary") or entry.get("summary") or "").strip().replace("\n", " ")[:360]
            papers.append({
                "id": paper_id[:60],
                "title": title,
                "summary": summary,
                "upvotes": int(paper.get("upvotes") or entry.get("upvotes") or 0),
                "published_at": str(entry.get("publishedAt") or paper.get("publishedAt") or ""),
                "url": paper_url,
            })
            if len(papers) >= limit:
                break
        return papers
    except Exception as exc:
        LOGGER.warning("Hugging Face daily papers unavailable (%s)", type(exc).__name__)
        return []


def get_dev_desk_data(now=None):
    """Collect GitHub trending repos, Hugging Face models, and HF daily papers."""
    now = now or datetime.now(config.LOCAL_TZ)
    repos = get_github_trending_repos(now=now)
    models = get_hf_trending_models()
    papers = get_hf_daily_papers()
    if not repos and not models and not papers:
        return None
    return {
        "github_repos": repos,
        "hf_models": models,
        "hf_papers": papers,
    }
