"""Strict data contracts and runtime validators for Website JSON snapshots."""
from datetime import datetime
from src.news import safe_url

SCHEMA_VERSION = "1.0"
VALIDATOR_VERSION = "1.0"

SECTION_NAMES = (
    "weather",
    "news",
    "hacker_news",
    "sports",
    "music",
    "nasa",
    "learning",
    "vocabulary",
    "calendar",
    "poetry",
    "fun",
    "youtube",
    "telegram",
    "dev_desk",
    "jobs",
    "games",
    "media_hub",
    "markets",
)

SECTION_PROVIDERS = {
    "weather": "OpenWeather",
    "news": "BBC RSS / Iranian News RSS & Zoomit",
    "hacker_news": "Hacker News API",
    "sports": "Sportradar",
    "music": "Spotify / iTunes US",
    "nasa": "NASA APOD",
    "learning": "Daily Insights",
    "vocabulary": "Personal Word Bank / Free Dictionary API",
    "calendar": "holidayapi.ir / PersianTools",
    "poetry": "Ganjoor (Hafez)",
    "fun": "meme-api.com / xkcd / Useless Facts / JokeAPI",
    "youtube": "YouTube Atom Feeds",
    "telegram": "Public Telegram Channels (t.me/s)",
    "dev_desk": "GitHub API / Hugging Face API",
    "jobs": "Jobinja / Telegram Jobs / Career Profile",
    "games": "Epic Games Store / GamerPower",
    "media_hub": "Open Library / iTunes Movies / TVMaze / Ganjoor",
    "markets": "TGJU Iran Markets",
}


def _is_nonempty_str(value, max_len=20000):
    return isinstance(value, str) and bool(value.strip()) and len(value) <= max_len


def _is_iso_timestamp(value):
    if not isinstance(value, str) or not value.strip():
        return False
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
        return dt.tzinfo is not None
    except ValueError:
        return False


def _is_optional_url(value):
    if value is None or value == "":
        return True
    return bool(safe_url(value))


def _is_number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _validate_image_obj(image, errors, prefix):
    if image is None:
        return
    if not isinstance(image, dict):
        errors.append(f"{prefix}: image must be an object or null")
        return
    url = image.get("url", "")
    if url and not safe_url(url):
        errors.append(f"{prefix}: invalid image.url")
    fb = image.get("fallback_url", "")
    if fb and not safe_url(fb):
        errors.append(f"{prefix}: invalid image.fallback_url")


def _validate_weather_data(data, errors):
    if not isinstance(data, dict):
        errors.append("weather.data must be an object")
        return
    if not _is_nonempty_str(data.get("city"), 120):
        errors.append("weather.city is required")
    cur = data.get("current")
    if not isinstance(cur, dict):
        errors.append("weather.current is required")
        return
    if not _is_number(cur.get("temp")):
        errors.append("weather.current.temp must be numeric")
    if not _is_nonempty_str(cur.get("description"), 200):
        errors.append("weather.current.description is required")
    if not isinstance(data.get("forecast"), list):
        errors.append("weather.forecast must be a list")
    else:
        for i, slot in enumerate(data["forecast"]):
            if not isinstance(slot, dict) or not _is_number(slot.get("temp")) or not _is_nonempty_str(slot.get("local_time"), 60):
                errors.append(f"weather.forecast[{i}] is invalid")


def _validate_news_items(items, errors, label):
    if not isinstance(items, list) or not items:
        errors.append(f"{label}.items must be a non-empty list")
        return
    for i, item in enumerate(items):
        if not isinstance(item, dict):
            errors.append(f"{label}.items[{i}] must be an object")
            continue
        if not _is_nonempty_str(item.get("id"), 120):
            errors.append(f"{label}.items[{i}].id is required")
        if not _is_nonempty_str(item.get("title"), 300):
            errors.append(f"{label}.items[{i}].title is required")
        if not safe_url(item.get("url", "")):
            errors.append(f"{label}.items[{i}].url must be a valid HTTP(S) URL")
        if not _is_optional_url(item.get("discussion_url", "")):
            errors.append(f"{label}.items[{i}].discussion_url is invalid")
        if not isinstance(item.get("key_points", []), list):
            errors.append(f"{label}.items[{i}].key_points must be a list")
        if not isinstance(item.get("topics", []), list):
            errors.append(f"{label}.items[{i}].topics must be a list")
        _validate_image_obj(item.get("image"), errors, f"{label}.items[{i}]")


def _validate_news_data(data, errors):
    if not isinstance(data, dict):
        errors.append("news.data must be an object")
        return
    _validate_news_items(data.get("items"), errors, "news")


def _validate_hacker_news_data(data, errors):
    if not isinstance(data, dict):
        errors.append("hacker_news.data must be an object")
        return
    _validate_news_items(data.get("items"), errors, "hacker_news")


def _validate_sports_data(data, errors):
    if not isinstance(data, dict) or not isinstance(data.get("groups"), list):
        errors.append("sports.groups must be a list")
        return
    total_matches = 0
    for gi, group in enumerate(data["groups"]):
        if not isinstance(group, dict) or not _is_nonempty_str(group.get("label"), 80):
            errors.append(f"sports.groups[{gi}] invalid label")
            continue
        matches = group.get("matches")
        if not isinstance(matches, list):
            errors.append(f"sports.groups[{gi}].matches must be a list")
            continue
        for mi, match in enumerate(matches):
            total_matches += 1
            if (not isinstance(match, dict)
                    or not _is_nonempty_str(match.get("home"), 120)
                    or not _is_nonempty_str(match.get("away"), 120)
                    or not _is_number(match.get("home_score"))
                    or not _is_number(match.get("away_score"))):
                errors.append(f"sports.groups[{gi}].matches[{mi}] is invalid")
    if total_matches == 0:
        errors.append("sports has no valid matches")


def _validate_music_data(data, errors):
    if not isinstance(data, dict):
        errors.append("music.data must be an object")
        return
    featured = data.get("featured")
    chart = data.get("chart")
    new_releases = data.get("new_releases")
    if not isinstance(chart, list) or not isinstance(new_releases, list):
        errors.append("music.chart and music.new_releases must be lists")
        return
    if featured is None and not chart and not new_releases:
        errors.append("music has no tracks")
        return
    all_tracks = ([featured] if featured else []) + chart + new_releases
    for i, track in enumerate(all_tracks):
        if (not isinstance(track, dict)
                or not _is_nonempty_str(track.get("title"), 200)
                or not _is_nonempty_str(track.get("artist"), 200)
                or not safe_url(track.get("url", ""))):
            errors.append(f"music track[{i}] is invalid")
        else:
            _validate_image_obj(track.get("image"), errors, f"music track[{i}]")


def _validate_nasa_data(data, errors):
    if not isinstance(data, dict):
        errors.append("nasa.data must be an object")
        return
    if not _is_nonempty_str(data.get("title"), 300):
        errors.append("nasa.title is required")
    if not _is_nonempty_str(data.get("explanation"), 5000):
        errors.append("nasa.explanation is required")
    if not safe_url(data.get("source_url", "")):
        errors.append("nasa.source_url is required")
    _validate_image_obj(data.get("image"), errors, "nasa")
    if not _is_optional_url(data.get("hd_url", "")):
        errors.append("nasa.hd_url is invalid")


def _validate_learning_data(data, errors):
    if not isinstance(data, dict) or not isinstance(data.get("items"), list) or not data["items"]:
        errors.append("learning.items must be a non-empty list")
        return
    for i, item in enumerate(data["items"]):
        if (not isinstance(item, dict)
                or not _is_nonempty_str(item.get("title"), 200)
                or not _is_nonempty_str(item.get("summary"), 2500)
                or not _is_nonempty_str(item.get("action"), 600)):
            errors.append(f"learning.items[{i}] is invalid")
        if not _is_optional_url(item.get("url", "")):
            errors.append(f"learning.items[{i}].url is invalid")


def _validate_vocabulary_data(data, errors):
    if not isinstance(data, dict) or not isinstance(data.get("items"), list) or not data["items"]:
        errors.append("vocabulary.items must be a non-empty list")
        return
    for i, item in enumerate(data["items"]):
        if (not isinstance(item, dict)
                or not _is_nonempty_str(item.get("word"), 180)
                or not _is_nonempty_str(item.get("definition"), 1200)):
            errors.append(f"vocabulary.items[{i}] is invalid")
        if not _is_optional_url(item.get("audio_url", "")):
            errors.append(f"vocabulary.items[{i}].audio_url is invalid")


def _validate_calendar_data(data, errors):
    if not isinstance(data, dict):
        errors.append("calendar.data must be an object")
        return
    if not _is_nonempty_str(data.get("date_jalali"), 100) or not _is_nonempty_str(data.get("date_gregorian"), 40):
        errors.append("calendar dates are required")
    if not isinstance(data.get("events"), list):
        errors.append("calendar.events must be a list")


def _validate_poetry_data(data, errors):
    if not isinstance(data, dict):
        errors.append("poetry.data must be an object")
        return
    if not _is_nonempty_str(data.get("title"), 200):
        errors.append("poetry.title is required")
    couplets = data.get("couplets")
    if not isinstance(couplets, list) or not couplets:
        errors.append("poetry.couplets must be a non-empty list")
    else:
        for i, pair in enumerate(couplets):
            if not isinstance(pair, list) or len(pair) != 2 or not all(_is_nonempty_str(line, 300) for line in pair):
                errors.append(f"poetry.couplets[{i}] must be a pair of non-empty lines")
    if not safe_url(data.get("source_url", "")):
        errors.append("poetry.source_url is required")


def _validate_fun_data(data, errors):
    if not isinstance(data, dict):
        errors.append("fun.data must be an object")
        return
    memes = data.get("memes")
    jokes = data.get("jokes")
    xkcd = data.get("xkcd")
    fact = data.get("fact")
    if not isinstance(memes, list) or not isinstance(jokes, list):
        errors.append("fun.memes and fun.jokes must be lists")
        return
    if not memes and not jokes and not xkcd and not fact:
        errors.append("fun has no items")
        return
    for i, meme in enumerate(memes):
        if not isinstance(meme, dict) or not _is_nonempty_str(meme.get("title"), 200) or not safe_url(meme.get("image_url", "")):
            errors.append(f"fun.memes[{i}] is invalid")
    if xkcd is not None:
        if not isinstance(xkcd, dict) or not _is_nonempty_str(xkcd.get("title"), 200) or not safe_url(xkcd.get("image_url", "")):
            errors.append("fun.xkcd is invalid")
    if fact is not None:
        if not isinstance(fact, dict) or not _is_nonempty_str(fact.get("text"), 800):
            errors.append("fun.fact is invalid")
    for i, joke in enumerate(jokes):
        if not isinstance(joke, dict) or not _is_nonempty_str(joke.get("text"), 800):
            errors.append(f"fun.jokes[{i}] is invalid")


def _validate_youtube_data(data, errors):
    if not isinstance(data, dict) or not isinstance(data.get("items"), list) or not data["items"]:
        errors.append("youtube.items must be a non-empty list")
        return
    for i, item in enumerate(data["items"]):
        if (not isinstance(item, dict)
                or not _is_nonempty_str(item.get("id"), 60)
                or not _is_nonempty_str(item.get("title"), 240)
                or not safe_url(item.get("url", ""))):
            errors.append(f"youtube.items[{i}] is invalid")
        if not _is_optional_url(item.get("thumbnail_url", "")):
            errors.append(f"youtube.items[{i}].thumbnail_url is invalid")


def _validate_telegram_data(data, errors):
    if not isinstance(data, dict) or not isinstance(data.get("items"), list) or not data["items"]:
        errors.append("telegram.items must be a non-empty list")
        return
    for i, item in enumerate(data["items"]):
        if (not isinstance(item, dict)
                or not _is_nonempty_str(item.get("username"), 60)
                or not _is_nonempty_str(item.get("text"), 800)
                or not safe_url(item.get("url", ""))):
            errors.append(f"telegram.items[{i}] is invalid")
        if not _is_optional_url(item.get("image_url", "")):
            errors.append(f"telegram.items[{i}].image_url is invalid")


def _validate_dev_desk_data(data, errors):
    if not isinstance(data, dict):
        errors.append("dev_desk.data must be an object")
        return
    repos = data.get("github_repos")
    models = data.get("hf_models")
    papers = data.get("hf_papers")
    if not isinstance(repos, list) or not isinstance(models, list) or not isinstance(papers, list):
        errors.append("dev_desk lists must be arrays")
        return
    if not repos and not models and not papers:
        errors.append("dev_desk has no items")
        return
    for i, repo in enumerate(repos):
        if not isinstance(repo, dict) or not _is_nonempty_str(repo.get("full_name"), 200) or not safe_url(repo.get("url", "")):
            errors.append(f"dev_desk.github_repos[{i}] is invalid")
    for i, model in enumerate(models):
        if not isinstance(model, dict) or not _is_nonempty_str(model.get("id"), 200) or not safe_url(model.get("url", "")):
            errors.append(f"dev_desk.hf_models[{i}] is invalid")
    for i, paper in enumerate(papers):
        if not isinstance(paper, dict) or not _is_nonempty_str(paper.get("title"), 300) or not safe_url(paper.get("url", "")):
            errors.append(f"dev_desk.hf_papers[{i}] is invalid")


def _validate_jobs_data(data, errors):
    if not isinstance(data, dict):
        errors.append("jobs.data must be an object")
        return
    jobs_list = data.get("jobs")
    links = data.get("search_links")
    if not isinstance(jobs_list, list) or not isinstance(links, list):
        errors.append("jobs.jobs and jobs.search_links must be lists")
        return
    if not jobs_list and not links:
        errors.append("jobs has no entries or search links")
        return
    for i, job in enumerate(jobs_list):
        if not isinstance(job, dict) or not _is_nonempty_str(job.get("title"), 240) or not safe_url(job.get("url", "")):
            errors.append(f"jobs.jobs[{i}] is invalid")
    for i, link in enumerate(links):
        if not isinstance(link, dict) or not _is_nonempty_str(link.get("name"), 160) or not safe_url(link.get("url", "")):
            errors.append(f"jobs.search_links[{i}] is invalid")


def _validate_games_data(data, errors):
    if not isinstance(data, dict):
        errors.append("games.data must be an object")
        return
    epic = data.get("epic_free")
    giveaways = data.get("giveaways")
    if not isinstance(epic, list) or not isinstance(giveaways, list):
        errors.append("games.epic_free and games.giveaways must be lists")
        return
    if not epic and not giveaways:
        errors.append("games has no items")
        return
    for i, g in enumerate(epic + giveaways):
        if not isinstance(g, dict) or not _is_nonempty_str(g.get("title"), 220) or not safe_url(g.get("url", "")):
            errors.append(f"games item[{i}] is invalid")
        if not _is_optional_url(g.get("image_url", "")):
            errors.append(f"games item[{i}].image_url is invalid")


def _validate_media_hub_data(data, errors):
    if not isinstance(data, dict):
        errors.append("media_hub.data must be an object")
        return
    books = data.get("books")
    movies = data.get("movies")
    series = data.get("series")
    poem = data.get("daily_poem")
    if not isinstance(books, list) or not isinstance(movies, list) or not isinstance(series, list):
        errors.append("media_hub collections must be lists")
        return
    if not books and not movies and not series and not poem:
        errors.append("media_hub has no items")
        return
    for i, item in enumerate(books + movies + series):
        if not isinstance(item, dict) or not _is_nonempty_str(item.get("title"), 220) or not safe_url(item.get("url", "")):
            errors.append(f"media_hub item[{i}] is invalid")
    if poem is not None:
        if (not isinstance(poem, dict)
                or not _is_nonempty_str(poem.get("title"), 220)
                or not isinstance(poem.get("lines"), list)
                or not poem["lines"]
                or not safe_url(poem.get("source_url", ""))):
            errors.append("media_hub.daily_poem is invalid")


def _validate_markets_data(data, errors):
    if not isinstance(data, dict):
        errors.append("markets.data must be an object")
        return
    items = data.get("items") or []
    crypto = data.get("crypto") or []
    if not isinstance(items, list) or not isinstance(crypto, list) or (not items and not crypto):
        errors.append("markets must contain at least one item or crypto entry")
        return
    for i, item in enumerate(items + crypto):
        if (not isinstance(item, dict)
                or not _is_nonempty_str(item.get("name"), 80)
                or not _is_number(item.get("price"))
                or not isinstance(item.get("history"), list)
                or not item["history"]):
            errors.append(f"markets entry[{i}] is invalid")


_SECTION_VALIDATORS = {
    "weather": _validate_weather_data,
    "news": _validate_news_data,
    "hacker_news": _validate_hacker_news_data,
    "sports": _validate_sports_data,
    "music": _validate_music_data,
    "nasa": _validate_nasa_data,
    "learning": _validate_learning_data,
    "vocabulary": _validate_vocabulary_data,
    "calendar": _validate_calendar_data,
    "poetry": _validate_poetry_data,
    "fun": _validate_fun_data,
    "youtube": _validate_youtube_data,
    "telegram": _validate_telegram_data,
    "dev_desk": _validate_dev_desk_data,
    "jobs": _validate_jobs_data,
    "games": _validate_games_data,
    "media_hub": _validate_media_hub_data,
    "markets": _validate_markets_data,
}


def validate_section_envelope(section, envelope):
    """Validate both metadata envelope and section-specific data contract.

    Returns (is_valid: bool, errors: list[str]).
    """
    errors = []
    if section not in _SECTION_VALIDATORS:
        return False, [f"Unknown section: {section}"]
    if not isinstance(envelope, dict):
        return False, ["Envelope must be a JSON object"]
    meta = envelope.get("metadata")
    if not isinstance(meta, dict):
        errors.append("metadata object is required")
    else:
        if meta.get("schema_version") != SCHEMA_VERSION:
            errors.append("Unsupported schema_version")
        if meta.get("section") != section:
            errors.append("metadata.section mismatch")
        if not _is_iso_timestamp(meta.get("generated_at")):
            errors.append("metadata.generated_at must be an ISO-8601 timestamp with timezone")
        if meta.get("status") != "valid":
            errors.append("metadata.status must be 'valid'")
        validation = meta.get("validation")
        if not isinstance(validation, dict) or validation.get("passed") is not True:
            errors.append("metadata.validation.passed must be true")
        elif not _is_iso_timestamp(validation.get("validated_at")):
            errors.append("metadata.validation.validated_at must be an ISO-8601 timestamp with timezone")
        source = meta.get("source")
        if not isinstance(source, dict) or not _is_nonempty_str(source.get("provider"), 160):
            errors.append("metadata.source.provider is required")
    _SECTION_VALIDATORS[section](envelope.get("data"), errors)
    return len(errors) == 0, errors


def validate_manifest(manifest):
    """Validate manifest.json structure and require at least one valid section."""
    errors = []
    if not isinstance(manifest, dict):
        return False, ["Manifest must be a JSON object"]
    if manifest.get("schema_version") != SCHEMA_VERSION:
        errors.append("Unsupported manifest schema_version")
    if not _is_iso_timestamp(manifest.get("generated_at")):
        errors.append("manifest.generated_at must be an ISO-8601 timestamp")
    if manifest.get("status") != "valid":
        errors.append("manifest.status must be 'valid'")
    sections = manifest.get("sections")
    if not isinstance(sections, dict):
        errors.append("manifest.sections must be an object")
    else:
        valid_count = 0
        for name, info in sections.items():
            if name not in SECTION_NAMES or not isinstance(info, dict):
                errors.append(f"Invalid manifest section entry: {name}")
                continue
            if info.get("status") == "valid":
                valid_count += 1
                if not _is_nonempty_str(info.get("file"), 80) or not _is_nonempty_str(info.get("hash"), 80):
                    errors.append(f"manifest.sections.{name} missing file or hash")
        if valid_count == 0:
            errors.append("Manifest must contain at least one valid section")
    return len(errors) == 0, errors
