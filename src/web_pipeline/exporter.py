"""Build, validate, merge with previous valid snapshots, and atomically export Website JSON."""
from datetime import datetime
import hashlib
import json
import logging
from pathlib import Path
import shutil
import tempfile

from src import config, writer
from src.news import safe_url
from src.web_pipeline.enricher import enrich_editorial_extras, enrich_news_and_hn, make_image_object
from src.web_pipeline.schemas import (
    SCHEMA_VERSION,
    SECTION_NAMES,
    SECTION_PROVIDERS,
    VALIDATOR_VERSION,
    validate_manifest,
    validate_section_envelope,
)

LOGGER = logging.getLogger(__name__)
MAX_SECTION_BYTES = 2 * 1024 * 1024


def _make_envelope(section, data, generated_at, validated_at, *, source_status="success", fallback_used=False):
    return {
        "metadata": {
            "schema_version": SCHEMA_VERSION,
            "section": section,
            "generated_at": generated_at,
            "status": "valid",
            "validation": {
                "passed": True,
                "validated_at": validated_at,
                "validator_version": VALIDATOR_VERSION,
                "errors": [],
            },
            "source": {
                "provider": SECTION_PROVIDERS[section],
                "status": source_status,
            },
            "fallback_used": fallback_used,
        },
        "data": data,
    }


def _load_previous_valid_section(previous_dir, section):
    if not previous_dir:
        return None
    path = Path(previous_dir) / f"{section}.json"
    if not path.is_file():
        return None
    try:
        raw_bytes = path.read_bytes()
        if len(raw_bytes) > MAX_SECTION_BYTES:
            raise ValueError("Previous section file exceeds size limit")
        envelope = json.loads(raw_bytes.decode("utf-8"))
        ok, errors = validate_section_envelope(section, envelope)
        if not ok:
            LOGGER.warning("Previous %s.json failed validation and was ignored: %s", section, "; ".join(errors))
            return None
        envelope["metadata"]["fallback_used"] = True
        envelope["metadata"]["source"]["status"] = "fallback_preserved"
        return envelope
    except Exception as exc:
        LOGGER.warning("Could not load previous %s.json (%s)", section, type(exc).__name__)
        return None


def _build_section_data(raw_snapshot):
    sections = raw_snapshot.get("sections") or {}
    news_items, hn_items = enrich_news_and_hn(sections.get("news"), sections.get("hacker_news"))
    extras = enrich_editorial_extras(sections.get("nasa"), sections.get("insights"), sections.get("fun"))

    built = {}

    # 1. Weather
    raw_weather = sections.get("weather")
    if raw_weather:
        built["weather"] = raw_weather

    # 2. News
    if news_items:
        categories = list(dict.fromkeys(item["category"] for item in news_items))
        built["news"] = {"categories": categories, "items": news_items}

    # 3. Hacker News
    if hn_items:
        built["hacker_news"] = {"items": hn_items}

    # 4. Sports
    raw_sports = sections.get("sports")
    if raw_sports and any(raw_sports.values()):
        groups = [
            {"label": label, "matches": matches}
            for label, matches in raw_sports.items()
            if matches
        ]
        if groups:
            built["sports"] = {"timezone": config.TIMEZONE, "groups": groups}

    # 5. Music
    spotify = sections.get("spotify_track")
    chart = sections.get("apple_music_chart") or []
    new_releases = sections.get("new_releases") or []
    featured = None
    if spotify and safe_url(spotify.get("link", "")):
        featured = {
            "title": spotify["title"],
            "artist": spotify["artist"],
            "url": safe_url(spotify["link"]),
            "source": "Spotify",
            "image": make_image_object(spotify.get("image_url", ""), alt=spotify["title"], source="Spotify"),
        }
    chart_out = [
        {
            "rank": item["rank"],
            "title": item["title"],
            "artist": item["artist"],
            "url": safe_url(item["link"]),
            "updated": item.get("updated", ""),
            "source": item.get("source", "iTunes US"),
            "image": make_image_object(item.get("image_url", ""), alt=item["title"], source="iTunes US"),
        }
        for item in chart
        if safe_url(item.get("link", ""))
    ]
    releases_out = [
        {
            "title": item["title"],
            "artist": item["artist"],
            "release_date": item.get("release_date", ""),
            "url": safe_url(item["link"]),
            "source": item.get("source", "iTunes US"),
            "image": make_image_object(item.get("image_url", ""), alt=item["title"], source="iTunes US"),
        }
        for item in new_releases
        if safe_url(item.get("link", ""))
    ]
    if featured or chart_out or releases_out:
        built["music"] = {"featured": featured, "chart": chart_out, "new_releases": releases_out}

    # 6. NASA APOD
    raw_nasa = sections.get("nasa")
    if raw_nasa:
        ai_nasa = extras.get("nasa") or {}
        built["nasa"] = {
            "date": raw_nasa["date"],
            "title": ai_nasa.get("title") or raw_nasa["title"],
            "original_title": raw_nasa["title"],
            "explanation": ai_nasa.get("summary") or raw_nasa["explanation"],
            "original_explanation": raw_nasa["explanation"],
            "key_points": ai_nasa.get("key_points") or [],
            "topics": ai_nasa.get("topics") or ["نجوم", "علم", "ناسا"],
            "ai_enriched": bool(ai_nasa.get("summary")),
            "media_type": raw_nasa.get("media_type", "image"),
            "image": make_image_object(raw_nasa.get("image_url", ""), alt=raw_nasa["title"], source="NASA APOD"),
            "hd_url": safe_url(raw_nasa.get("hd_url", "")),
            "copyright": raw_nasa.get("copyright") or "NASA / APOD",
            "source_url": safe_url(raw_nasa.get("source_url", "")),
        }

    # 7. Learning insights
    raw_insights = sections.get("insights") or []
    if raw_insights:
        learning_items = []
        for item in raw_insights:
            ai_ins = extras.get(f"insight-{item['id']}") or {}
            # Preserve structured Markdown notes from the personal knowledge bank verbatim
            has_markdown = "\n" in (item.get("summary") or "")
            summary_text = item["summary"] if has_markdown else (ai_ins.get("summary") or item["summary"])
            learning_items.append({
                "id": item["id"],
                "title": item["title"] if has_markdown else (ai_ins.get("title") or item["title"]),
                "summary": summary_text,
                "action": ai_ins.get("action") or item["action"],
                "key_points": ai_ins.get("key_points") or [],
                "topics": ai_ins.get("topics") or ([item["domain"]] if item.get("domain") else ["یادگیری"]),
                "source": item.get("source", ""),
                "url": safe_url(item.get("link", "")),
                "ai_enriched": bool(ai_ins.get("summary")) and not has_markdown,
            })
        built["learning"] = {"items": learning_items}

    # 8. Vocabulary
    raw_vocab = sections.get("vocabulary") or []
    if raw_vocab:
        built["vocabulary"] = {"items": raw_vocab}

    # 9. Calendar
    raw_calendar = sections.get("calendar")
    if raw_calendar:
        built["calendar"] = raw_calendar

    # 10. Poetry (Hafez)
    raw_poetry = sections.get("poetry")
    if raw_poetry:
        explanation, explanation_label = writer.explain_hafez(
            raw_poetry["title"], raw_poetry["verse"], raw_poetry.get("source_summary", "")
        )
        built["poetry"] = {
            "title": raw_poetry["title"],
            "local_date": raw_poetry["local_date"],
            "couplets": raw_poetry["couplets"],
            "explanation": explanation,
            "explanation_label": explanation_label,
            "source": raw_poetry.get("source", "گنجور"),
            "source_url": safe_url(raw_poetry.get("source_url", "")),
        }

    # 11. Fun & Easter Eggs
    raw_fun = sections.get("fun")
    if raw_fun:
        xkcd = raw_fun.get("xkcd")
        if xkcd:
            ai_xkcd = extras.get("xkcd") or {}
            xkcd = {**xkcd, "alt_fa": ai_xkcd.get("summary", "")}
        fact = raw_fun.get("fact")
        if fact:
            ai_fact = extras.get("fact") or {}
            fact = {**fact, "text_fa": ai_fact.get("summary", "")}
        built["fun"] = {
            "memes": raw_fun.get("memes") or [],
            "xkcd": xkcd,
            "fact": fact,
            "jokes": raw_fun.get("jokes") or [],
        }

    # 12–18. Expanded Phase 2+ Sections (YouTube, Telegram, Dev Desk, Jobs, Games, Media Hub, Markets)
    for key in ("youtube", "telegram", "dev_desk", "jobs", "games", "media_hub", "markets"):
        val = sections.get(key)
        if val:
            built[key] = val

    return built


def _channel_join_url():
    if config.CHANNEL_JOIN_URL:
        return safe_url(config.CHANNEL_JOIN_URL)
    handle = (config.MEMBERSHIP_CHANNEL_ID or "").lstrip("@")
    return f"https://t.me/{handle}" if handle else ""


def build_web_snapshot(raw_snapshot, previous_dir=None, now=None):
    """Build and strictly validate all website section envelopes + manifest.

    Preserves previous valid section JSON from previous_dir whenever a section fails or is invalid.
    """
    now = now or datetime.now(config.LOCAL_TZ)
    generated_at = raw_snapshot.get("collected_at") or now.isoformat()
    validated_at = now.isoformat()

    candidate_data = _build_section_data(raw_snapshot)
    final_envelopes = {}
    manifest_sections = {}

    for section in SECTION_NAMES:
        data = candidate_data.get(section)
        envelope = None
        if data is not None:
            candidate = _make_envelope(section, data, generated_at, validated_at)
            ok, errors = validate_section_envelope(section, candidate)
            if ok:
                envelope = candidate
            else:
                LOGGER.warning("Section %s rejected by web validator: %s", section, "; ".join(errors))

        if envelope is None:
            fallback = _load_previous_valid_section(previous_dir, section)
            if fallback is not None:
                envelope = fallback

        if envelope is not None:
            serialized = json.dumps(envelope, ensure_ascii=False, sort_keys=True).encode("utf-8")
            content_hash = hashlib.sha256(serialized).hexdigest()[:12]
            final_envelopes[section] = envelope
            manifest_sections[section] = {
                "file": f"{section}.json",
                "status": "valid",
                "generated_at": envelope["metadata"]["generated_at"],
                "fallback_used": bool(envelope["metadata"].get("fallback_used")),
                "hash": content_hash,
            }
        else:
            manifest_sections[section] = {
                "file": f"{section}.json",
                "status": "unavailable",
                "generated_at": None,
                "fallback_used": False,
                "hash": "",
            }

    manifest_digest = hashlib.sha256(
        json.dumps(manifest_sections, sort_keys=True).encode("utf-8")
    ).hexdigest()[:12]

    manifest = {
        "schema_version": SCHEMA_VERSION,
        "generated_at": generated_at,
        "local_stamp": raw_snapshot.get("local_stamp", ""),
        "timezone": raw_snapshot.get("timezone", config.TIMEZONE),
        "status": "valid",
        "build_id": manifest_digest,
        "bot_promo": {
            "bot_name": "Morning Bot",
            "channel_handle": config.MEMBERSHIP_CHANNEL_ID,
            "channel_url": _channel_join_url(),
            "bot_url": safe_url(config.TELEGRAM_BOT_URL),
        },
        "sections": manifest_sections,
    }

    ok, errors = validate_manifest(manifest)
    if not ok:
        raise ValueError("Web manifest validation failed: " + "; ".join(errors))

    return manifest, final_envelopes


def export_web_data(raw_snapshot, output_dir, previous_dir=None, now=None):
    """Validate and atomically write manifest.json + section JSON files into output_dir."""
    manifest, envelopes = build_web_snapshot(raw_snapshot, previous_dir=previous_dir, now=now)
    out_path = Path(output_dir)
    out_path.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(prefix="web-data-stage-", dir=str(out_path.parent)) as tmp:
        stage = Path(tmp)
        for section, envelope in envelopes.items():
            payload = json.dumps(envelope, ensure_ascii=False, indent=2).encode("utf-8")
            if len(payload) > MAX_SECTION_BYTES:
                raise ValueError(f"Section {section}.json exceeds size limit")
            # Re-validate after JSON round-trip to guarantee serialized output integrity.
            reloaded = json.loads(payload.decode("utf-8"))
            ok, errors = validate_section_envelope(section, reloaded)
            if not ok:
                raise ValueError(f"Post-serialization validation failed for {section}: {'; '.join(errors)}")
            (stage / f"{section}.json").write_bytes(payload)

        manifest_bytes = json.dumps(manifest, ensure_ascii=False, indent=2).encode("utf-8")
        ok, errors = validate_manifest(json.loads(manifest_bytes.decode("utf-8")))
        if not ok:
            raise ValueError(f"Post-serialization manifest validation failed: {'; '.join(errors)}")
        (stage / "manifest.json").write_bytes(manifest_bytes)

        # Clean stale section files that are no longer valid, then move staged files in.
        for section in SECTION_NAMES:
            target = out_path / f"{section}.json"
            staged = stage / f"{section}.json"
            if staged.exists():
                shutil.move(str(staged), str(target))
            elif target.exists():
                target.unlink()
        shutil.move(str(stage / "manifest.json"), str(out_path / "manifest.json"))

    valid_sections = [s for s, info in manifest["sections"].items() if info["status"] == "valid" and not info["fallback_used"]]
    fallback_sections = [s for s, info in manifest["sections"].items() if info["status"] == "valid" and info["fallback_used"]]
    missing_sections = [s for s, info in manifest["sections"].items() if info["status"] != "valid"]
    return {
        "valid_sections": valid_sections,
        "fallback_sections": fallback_sections,
        "missing_sections": missing_sections,
        "manifest_path": str(out_path / "manifest.json"),
    }
