"""Media Hub collector: trending books, movies/series, and diverse Persian poets (zero-key)."""
from datetime import datetime
import logging
import os

from src import config
from src.http_client import request_json
from src.news import safe_url
from src.writer import plain_field

LOGGER = logging.getLogger(__name__)

# Curated Persian poets on Ganjoor (id -> display name)
DIVERSE_POETS = (
    (7, "سعدی"),
    (5, "مولانا"),
    (3, "خیام"),
    (26, "سهراب سپهری"),
    (28, "فروغ فرخزاد"),
    (27, "پروین اعتصامی"),
    (29, "نیما یوشیج"),
    (9, "عطار"),
)


def get_trending_books(limit=6):
    """Fetch daily trending books from Open Library (zero API key)."""
    url = f"https://openlibrary.org/trending/daily.json?limit={min(limit + 4, 15)}"
    try:
        data = request_json(url, timeout=12, attempts=2)
        works = data.get("works") if isinstance(data, dict) else None
        if not isinstance(works, list):
            return []
        books = []
        for work in works:
            if not isinstance(work, dict):
                continue
            title = str(work.get("title") or "").strip()[:180]
            key = str(work.get("key") or "").strip()
            book_url = safe_url(f"https://openlibrary.org{key}") if key.startswith("/") else ""
            if not title or not book_url:
                continue
            authors = work.get("author_name") or []
            author = str(authors[0]).strip()[:120] if authors else "Unknown"
            cover_id = work.get("cover_i")
            cover_url = safe_url(f"https://covers.openlibrary.org/b/id/{cover_id}-M.jpg") if cover_id else ""
            books.append({
                "title": title,
                "author": author,
                "year": work.get("first_publish_year") or "",
                "cover_url": cover_url,
                "url": book_url,
                "source": "Open Library",
            })
            if len(books) >= limit:
                break
        return books
    except Exception as exc:
        LOGGER.warning("Open Library trending books unavailable (%s)", type(exc).__name__)
        return []


def get_trending_movies(limit=6):
    """Fetch trending movies via TMDB (if TMDB_API_KEY set) or free iTunes Top Movies RSS."""
    tmdb_key = os.getenv("TMDB_API_KEY", "").strip()
    if tmdb_key:
        try:
            url = f"https://api.themoviedb.org/3/trending/movie/week?api_key={tmdb_key}"
            data = request_json(url, timeout=12, attempts=2)
            results = data.get("results") if isinstance(data, dict) else []
            movies = []
            for m in results[:limit]:
                title = str(m.get("title") or "").strip()[:180]
                mid = m.get("id")
                poster = m.get("poster_path") or ""
                if not title or not mid:
                    continue
                movies.append({
                    "title": title,
                    "overview": str(m.get("overview") or "").strip()[:280],
                    "release_date": str(m.get("release_date") or "")[:20],
                    "rating": round(float(m.get("vote_average") or 0), 1),
                    "poster_url": safe_url(f"https://image.tmdb.org/t/p/w342{poster}") if poster else "",
                    "url": safe_url(f"https://www.themoviedb.org/movie/{mid}"),
                    "source": "TMDB",
                })
            if movies:
                return movies
        except Exception as exc:
            LOGGER.warning("TMDB movies unavailable (%s); falling back to iTunes", type(exc).__name__)

    # Free zero-key fallback: Apple iTunes Top Movies RSS
    url = f"https://itunes.apple.com/us/rss/topmovies/limit={min(limit, 10)}/json"
    try:
        data = request_json(url, timeout=12, attempts=2)
        entries = ((data or {}).get("feed") or {}).get("entry") or []
        movies = []
        for entry in entries:
            if not isinstance(entry, dict):
                continue
            title = str((entry.get("im:name") or {}).get("label") or "").strip()[:180]
            summary = str((entry.get("summary") or {}).get("label") or "").strip()[:260]
            release = str((entry.get("im:releaseDate") or {}).get("label") or "")[:10]
            link_raw = entry.get("link")
            movie_url = ""
            if isinstance(link_raw, list) and link_raw:
                movie_url = safe_url((link_raw[0].get("attributes") or {}).get("href") or "")
            elif isinstance(link_raw, dict):
                movie_url = safe_url((link_raw.get("attributes") or {}).get("href") or "")
            images = entry.get("im:image") or []
            poster = safe_url(images[-1].get("label") or "") if images and isinstance(images[-1], dict) else ""
            if not title or not movie_url:
                continue
            movies.append({
                "title": title,
                "overview": summary,
                "release_date": release,
                "rating": 0,
                "poster_url": poster,
                "url": movie_url,
                "source": "iTunes Movies",
            })
            if len(movies) >= limit:
                break
        return movies
    except Exception as exc:
        LOGGER.warning("iTunes top movies unavailable (%s)", type(exc).__name__)
        return []


def get_trending_series(limit=6):
    """Fetch trending TV series via TMDB (if key set) or free TVMaze web schedule."""
    tmdb_key = os.getenv("TMDB_API_KEY", "").strip()
    if tmdb_key:
        try:
            url = f"https://api.themoviedb.org/3/trending/tv/week?api_key={tmdb_key}"
            data = request_json(url, timeout=12, attempts=2)
            results = data.get("results") if isinstance(data, dict) else []
            series = []
            for s in results[:limit]:
                title = str(s.get("name") or "").strip()[:180]
                sid = s.get("id")
                poster = s.get("poster_path") or ""
                if not title or not sid:
                    continue
                series.append({
                    "title": title,
                    "overview": str(s.get("overview") or "").strip()[:280],
                    "release_date": str(s.get("first_air_date") or "")[:20],
                    "rating": round(float(s.get("vote_average") or 0), 1),
                    "poster_url": safe_url(f"https://image.tmdb.org/t/p/w342{poster}") if poster else "",
                    "url": safe_url(f"https://www.themoviedb.org/tv/{sid}"),
                    "source": "TMDB",
                })
            if series:
                return series
        except Exception as exc:
            LOGGER.warning("TMDB series unavailable (%s); falling back to TVMaze", type(exc).__name__)

    # Free zero-key fallback: TVMaze web/streaming schedule
    url = "https://api.tvmaze.com/schedule/web"
    try:
        data = request_json(url, timeout=12, attempts=2)
        if not isinstance(data, list):
            return []
        series = []
        seen = set()
        for ep in data:
            if not isinstance(ep, dict):
                continue
            show = ((ep.get("_embedded") or {}).get("show")) or {}
            title = str(show.get("name") or "").strip()[:180]
            show_url = safe_url(show.get("url") or "")
            if not title or not show_url or title.casefold() in seen:
                continue
            seen.add(title.casefold())
            image = show.get("image") or {}
            poster = safe_url(image.get("medium") or image.get("original") or "")
            rating = (show.get("rating") or {}).get("average") or 0
            series.append({
                "title": title,
                "overview": plain_field(show.get("summary") or "", 260),
                "release_date": str(show.get("premiered") or "")[:20],
                "rating": round(float(rating), 1) if rating else 0,
                "poster_url": poster,
                "url": show_url,
                "source": "TVMaze",
            })
            if len(series) >= limit:
                break
        return series
    except Exception as exc:
        LOGGER.warning("TVMaze series unavailable (%s)", type(exc).__name__)
        return []


def get_diverse_poem(now=None):
    """Fetch a daily poem from a rotating classic/modern Persian poet via Ganjoor."""
    now = (now or datetime.now(config.LOCAL_TZ)).astimezone(config.LOCAL_TZ)
    poet_id, poet_name = DIVERSE_POETS[now.date().toordinal() % len(DIVERSE_POETS)]
    url = f"https://api.ganjoor.net/api/ganjoor/poem/random?poetId={poet_id}"
    try:
        data = request_json(url, timeout=10, attempts=1)
        if not isinstance(data, dict):
            return None
        title = plain_field(data.get("fullTitle") or "", 180)
        full_url = data.get("fullUrl") or ""
        source_url = safe_url("https://ganjoor.net" + full_url) if full_url.startswith("/") else ""
        raw_text = data.get("plainText") or ""
        lines = [line.strip() for line in raw_text.splitlines() if line.strip()]
        if not title or not source_url or len(lines) < 2:
            return None
        excerpt_lines = lines[:12]
        derived_poet = title.split("»")[0].strip() if "»" in title else poet_name
        return {
            "poet": derived_poet or poet_name,
            "title": title,
            "lines": [plain_field(line, 240) for line in excerpt_lines],
            "source": "گنجور",
            "source_url": source_url,
        }
    except Exception as exc:
        LOGGER.warning("Diverse Ganjoor poem unavailable (%s)", type(exc).__name__)
        return None


def get_media_hub_data(now=None):
    """Collect trending books, movies, series, and rotating Persian poet."""
    now = now or datetime.now(config.LOCAL_TZ)
    books = get_trending_books()
    movies = get_trending_movies()
    series = get_trending_series()
    poem = get_diverse_poem(now=now)
    if not books and not movies and not series and not poem:
        return None
    return {
        "books": books,
        "movies": movies,
        "series": series,
        "daily_poem": poem,
    }
