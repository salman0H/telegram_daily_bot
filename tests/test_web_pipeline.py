"""Offline tests for src/web_pipeline: schema validation, Groq enrichment, fallback preservation, atomic export."""
from datetime import datetime
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from src import config, main
from src.web_pipeline import build_web_snapshot, export_web_data, validate_manifest, validate_section_envelope

NOW = datetime(2026, 12, 5, 7, 0, tzinfo=config.LOCAL_TZ)


def _sample_raw_snapshot():
    return {
        "collected_at": NOW.isoformat(),
        "local_stamp": "۱۴۰۵/۰۹/۱۴ · ۰۷:۰۰",
        "timezone": config.TIMEZONE,
        "sections": {
            "weather": {
                "city": "مشهد",
                "timezone": "Asia/Tehran",
                "source": "OpenWeather",
                "current": {"temp": 14.0, "feels_like": 13.0, "humidity": 40, "description": "صاف", "icon": "01d", "wind_speed": 2.5},
                "forecast": [{"timestamp": NOW.isoformat(), "local_time": "12/05، 10:00", "temp": 16.0, "description": "آفتابی", "icon": "01d"}],
            },
            "news": {
                "علم و فناوری": [{
                    "title": "New AI chip unveiled",
                    "summary": "A new AI accelerator chip launches today.",
                    "link": "https://www.bbc.com/news/tech-123",
                    "source": "BBC",
                    "published_at": NOW.isoformat(),
                    "image_url": "https://ichef.bbci.co.uk/news/240/cpsprodpb/test.jpg",
                }]
            },
            "hacker_news": [{
                "title": "Show HN: Fast static site generator",
                "summary": "Built in Python.",
                "link": "https://example.org/ssg",
                "discussion_url": "https://news.ycombinator.com/item?id=999",
                "source": "Hacker News",
                "published_at": NOW.isoformat(),
                "score": 180,
                "comments": 45,
                "image_url": "",
            }],
            "sports": {
                "فوتبال": [{
                    "id": "m1", "sport": "soccer", "home": "Arsenal", "away": "Chelsea",
                    "home_score": 2, "away_score": 1, "start_time": NOW.isoformat(),
                    "competition": "Premier League", "status": "closed",
                }],
                "بسکتبال": [],
            },
            "spotify_track": {
                "title": "Midnight Pulse",
                "artist": "Retro Synth",
                "link": "https://open.spotify.com/track/abc",
                "image_url": "https://i.scdn.co/image/cover.jpg",
            },
            "apple_music_chart": [],
            "new_releases": [{
                "title": "Fresh Beat",
                "artist": "Indie Band",
                "release_date": "2026-12-01",
                "link": "https://music.apple.com/us/album/123",
                "image_url": "https://is1-ssl.mzstatic.com/image/thumb/100x100bb.jpg",
                "source": "iTunes US",
            }],
            "nasa": {
                "date": "2026-12-05",
                "title": "Orion Nebula",
                "explanation": "A bright nebula visible to the naked eye.",
                "media_type": "image",
                "image_url": "https://apod.nasa.gov/apod/image/orion.jpg",
                "hd_url": "https://apod.nasa.gov/apod/image/orion_hd.jpg",
                "copyright": "NASA",
                "source_url": "https://apod.nasa.gov/apod/ap261205.html",
            },
            "insights": [{
                "id": "k1",
                "title": "اصل تفکیک وظایف",
                "summary": "جداسازی جمع‌آوری داده از نمایش، تغییر را ارزان می‌کند.",
                "action": "امروز یک تابع بزرگ را به دو تابع مستقل بشکن.",
                "source": "Engineering Notes",
                "link": "https://example.org/soc",
            }],
            "vocabulary": [{
                "id": 1, "word": "resilient", "translation": "تاب‌آور", "part_of_speech": "adjective",
                "definition": "Able to recover quickly from difficult conditions.",
                "synonyms": ["strong", "tough"], "ipa": "/rɪˈzɪl.jənt/",
                "audio_url": "https://example.org/resilient.mp3", "examples": ["A resilient system."],
                "example_source": "local", "syllables": {"count": 3, "parts": ["re", "sil", "ient"]},
                "frequency": 42, "dictionary_source": "https://api.dictionaryapi.dev/api/v2/entries/en/resilient",
            }],
            "calendar": {
                "date_gregorian": "2026-12-05",
                "date_jalali": "۱۴۰۵/۰۹/۱۴",
                "local_stamp": "۱۴۰۵/۰۹/۱۴ · ۰۷:۰۰",
                "timezone": "Asia/Tehran",
                "is_holiday": False,
                "events": ["روز نمونه"],
                "available": True,
                "source": "holidayapi.ir",
                "source_url": "https://holidayapi.ir",
            },
            "poetry": {
                "title": "حافظ » غزلیات » غزل ۱",
                "path": "/hafez/ghazal/sh1",
                "local_date": "۱۴۰۵/۰۹/۱۴",
                "couplets": [["مصرع اول", "مصرع دوم"]],
                "verse": "مصرع اول\nمصرع دوم",
                "source_summary": "برداشت ادبی کامل و معتبر دربارهٔ این غزل زیبای حافظ شیرازی که از گنجور آمده است.",
                "source": "گنجور",
                "source_url": "https://ganjoor.net/hafez/ghazal/sh1",
            },
            "fun": {
                "memes": [{
                    "id": "reddit-1", "title": "Works on my machine",
                    "image_url": "https://i.redd.it/meme1.jpg", "post_url": "https://redd.it/1",
                    "subreddit": "ProgrammerHumor", "author": "dev", "ups": 900,
                    "source": "meme-api.com (Reddit)", "source_url": "https://redd.it/1",
                }],
                "xkcd": {
                    "num": 3000, "title": "Standards", "image_url": "https://imgs.xkcd.com/comics/standards.png",
                    "alt": "Now there are 15 competing standards.", "date": "2026-12-05",
                    "source": "xkcd", "source_url": "https://xkcd.com/3000/",
                },
                "fact": {"id": "f1", "text": "Honey never spoils.", "source": "djtech.net", "source_url": "", "permalink": ""},
                "jokes": [{"id": "j1", "type": "single", "category": "Programming", "text": "Why dark mode?", "setup": "", "delivery": "", "source": "JokeAPI"}],
            },
            "youtube": {
                "channels_checked": 37,
                "new_today_count": 1,
                "categories": ["tech_ai"],
                "items": [{
                    "id": "vid123", "title": "React 19", "description": "Deep dive",
                    "url": "https://www.youtube.com/watch?v=vid123",
                    "thumbnail_url": "https://i.ytimg.com/vi/vid123/hqdefault.jpg",
                    "channel_name": "Fireship", "channel_handle": "@Fireship",
                    "category": "tech_ai", "published_at": NOW.isoformat(),
                    "is_new_today": True, "views": 1000,
                }],
            },
            "telegram": {
                "channels_checked": 18,
                "categories": ["dev"],
                "items": [{
                    "id": "jadivarlog-1", "username": "jadivarlog", "channel_name": "جادی",
                    "category": "dev", "title": "لینوکس", "text": "انتشار نسخه جدید کرنل لینوکس با بهبودهای شبکه و امنیت",
                    "url": "https://t.me/jadivarlog/1", "image_url": "", "views": "5K", "published_at": NOW.isoformat(),
                }],
            },
            "dev_desk": {
                "github_repos": [{"name": "ui", "full_name": "org/ui", "description": "Fast UI", "url": "https://github.com/org/ui", "stars": 500, "language": "TypeScript", "topics": ["react"], "created_at": NOW.isoformat()}],
                "hf_models": [{"id": "org/m1", "pipeline_tag": "text-generation", "likes": 50, "downloads": 1000, "url": "https://huggingface.co/org/m1"}],
                "hf_papers": [{"id": "2612.1", "title": "Fast LLM", "summary": "Short", "upvotes": 20, "published_at": NOW.isoformat(), "url": "https://huggingface.co/papers/2612.1"}],
            },
            "jobs": {
                "candidate_headline": "Frontend Developer | React & TypeScript",
                "preferred_locations": ["Mashhad"],
                "jobs": [{"title": "React Dev", "company": "Acme", "location": "مشهد", "summary": "React", "url": "https://jobinja.ir/companies/acme/jobs/1", "source": "Jobinja", "match_score": 85, "matched_skills": ["React"]}],
                "search_links": [{"id": "linkedin", "name": "LinkedIn", "provider": "linkedin", "url": "https://www.linkedin.com/jobs/search/?keywords=React"}],
            },
            "games": {
                "epic_free": [{"title": "Space Quest", "description": "Free", "platform": "Epic", "status": "free_now", "worth": "Free", "image_url": "", "url": "https://store.epicgames.com/en-US/p/space"}],
                "giveaways": [],
            },
            "media_hub": {
                "books": [{"title": "Dune", "author": "Frank Herbert", "year": 1965, "cover_url": "", "url": "https://openlibrary.org/works/OL1W", "source": "Open Library"}],
                "movies": [],
                "series": [],
                "daily_poem": {"poet": "سعدی", "title": "سعدی » غزل ۱", "lines": ["اول دفتر به نام ایزد دانا"], "source": "گنجور", "source_url": "https://ganjoor.net/saadi/divan/ghazals/sh1"},
            },
            "markets": {
                "source": "TGJU",
                "items": [{
                    "id": "usd", "name": "دلار آزاد", "unit": "تومان", "price": 292500,
                    "change_pct": -0.51, "direction": "down", "updated_jalali": "1405/09/15",
                    "history": [{"date": "1405/09/14", "value": 294000}, {"date": "1405/09/15", "value": 292500}],
                    "source": "TGJU",
                }],
            },
        },
    }


class WebPipelineTests(unittest.TestCase):
    def test_full_build_and_atomic_export_with_groq_enrichment(self):
        news_ai = [
            {
                "id": "bbc-1",
                "title": "رونمایی از تراشه جدید هوش مصنوعی",
                "summary": "تراشه جدید شتاب‌دهنده هوش مصنوعی امروز معرفی شد.",
                "key_points": ["افزایش سرعت پردازش", "مصرف انرژی کمتر"],
                "topics": ["هوش مصنوعی", "فناوری"],
                "importance": 9,
            },
            {
                "id": "hn-1",
                "title": "ابزار سریع ساخت سایت استاتیک",
                "summary": "یک مولد سایت استاتیک با پایتون در هکرنیوز معرفی شد.",
                "key_points": ["ساخته شده با پایتون"],
                "topics": ["برنامه‌نویسی", "وب"],
                "importance": 7,
            },
        ]
        extras_ai = [
            {"id": "nasa", "title": "سحابی جبار", "summary": "سحابی درخشان قابل مشاهده با چشم غیرمسلح.", "action": "", "key_points": ["قابل مشاهده با چشم غیرمسلح"], "topics": ["نجوم"]},
            {"id": "insight-k1", "title": "تفکیک وظایف", "summary": "جداسازی لایه داده و نمایش.", "action": "یک تابع را تفکیک کن.", "key_points": ["کاهش وابستگی"], "topics": ["معماری"]},
            {"id": "xkcd", "title": "استانداردها", "summary": "حالا ۱۵ استاندارد رقیب وجود دارد.", "action": "", "key_points": [], "topics": []},
            {"id": "fact", "title": "فکت روز", "summary": "عسل هرگز فاسد نمی‌شود.", "action": "", "key_points": [], "topics": []},
        ]
        with tempfile.TemporaryDirectory() as tmpdir, \
             patch("src.web_pipeline.enricher._call_groq_web", side_effect=[news_ai, extras_ai]):
            out_dir = Path(tmpdir) / "data"
            summary = export_web_data(_sample_raw_snapshot(), out_dir, now=NOW)
            self.assertEqual(len(summary["valid_sections"]), 18)
            self.assertEqual(summary["fallback_sections"], [])
            self.assertEqual(summary["missing_sections"], [])

            manifest = json.loads((out_dir / "manifest.json").read_text(encoding="utf-8"))
            ok, errors = validate_manifest(manifest)
            self.assertTrue(ok, errors)

            news_env = json.loads((out_dir / "news.json").read_text(encoding="utf-8"))
            self.assertTrue(news_env["data"]["items"][0]["ai_enriched"])
            self.assertEqual(news_env["data"]["items"][0]["importance"], 9)
            # Verify BBC image upgraded to 1024px with original fallback
            self.assertIn("/1024/", news_env["data"]["items"][0]["image"]["url"])
            self.assertIn("/240/", news_env["data"]["items"][0]["image"]["fallback_url"])

            fun_env = json.loads((out_dir / "fun.json").read_text(encoding="utf-8"))
            self.assertEqual(fun_env["data"]["fact"]["text_fa"], "عسل هرگز فاسد نمی‌شود.")

    def test_preserves_previous_valid_section_when_collector_fails(self):
        with tempfile.TemporaryDirectory() as tmpdir, \
             patch("src.web_pipeline.enricher._call_groq_web", return_value=None):
            prev_dir = Path(tmpdir) / "prev"
            out_dir = Path(tmpdir) / "out"
            export_web_data(_sample_raw_snapshot(), prev_dir, now=NOW)

            # Second run where weather and nasa fail completely
            broken_raw = _sample_raw_snapshot()
            broken_raw["sections"]["weather"] = None
            broken_raw["sections"]["nasa"] = None

            summary = export_web_data(broken_raw, out_dir, previous_dir=prev_dir, now=NOW)
            self.assertIn("weather", summary["fallback_sections"])
            self.assertIn("nasa", summary["fallback_sections"])
            self.assertEqual(summary["missing_sections"], [])

            weather_env = json.loads((out_dir / "weather.json").read_text(encoding="utf-8"))
            self.assertTrue(weather_env["metadata"]["fallback_used"])
            self.assertEqual(weather_env["metadata"]["source"]["status"], "fallback_preserved")

    def test_corrupted_previous_json_is_rejected_not_copied(self):
        with tempfile.TemporaryDirectory() as tmpdir, \
             patch("src.web_pipeline.enricher._call_groq_web", return_value=None):
            prev_dir = Path(tmpdir) / "prev"
            prev_dir.mkdir()
            # Write invalid weather.json (missing metadata.validation.passed)
            (prev_dir / "weather.json").write_text(json.dumps({"metadata": {"status": "invalid"}, "data": {}}), encoding="utf-8")

            raw = _sample_raw_snapshot()
            raw["sections"]["weather"] = None
            out_dir = Path(tmpdir) / "out"
            summary = export_web_data(raw, out_dir, previous_dir=prev_dir, now=NOW)
            self.assertIn("weather", summary["missing_sections"])
            self.assertFalse((out_dir / "weather.json").exists())

    def test_validator_rejects_unsafe_urls_and_invalid_envelopes(self):
        ok, errors = validate_section_envelope("weather", {"metadata": {"schema_version": "999"}, "data": {}})
        self.assertFalse(ok)
        self.assertTrue(errors)

        bad_news = {
            "metadata": {
                "schema_version": "1.0", "section": "news", "generated_at": NOW.isoformat(),
                "status": "valid", "validation": {"passed": True, "validated_at": NOW.isoformat(), "validator_version": "1.0"},
                "source": {"provider": "BBC RSS", "status": "success"},
            },
            "data": {"items": [{"id": "1", "title": "Bad", "url": "javascript:alert(1)", "key_points": [], "topics": []}]},
        }
        ok, errors = validate_section_envelope("news", bad_news)
        self.assertFalse(ok)

    def test_main_run_web_only_mode_skips_telegram(self):
        with tempfile.TemporaryDirectory() as tmpdir, \
             patch("src.main.collect_raw_snapshot", return_value=_sample_raw_snapshot()), \
             patch("src.web_pipeline.enricher._call_groq_web", return_value=None), \
             patch("src.main.telegram_sender.send_illustrated_message", side_effect=AssertionError("Must not send Telegram")):
            out_dir = Path(tmpdir) / "webdata"
            code = main.run(export_web_data=str(out_dir), web_only=True)
            self.assertEqual(code, 0)
            self.assertTrue((out_dir / "manifest.json").is_file())

    def test_fetch_previous_snapshots_saves_only_valid_sections(self):
        from src.web_pipeline.fetch_previous import fetch_previous_snapshots
        with patch("src.web_pipeline.enricher._call_groq_web", return_value=None):
            manifest, envelopes = build_web_snapshot(_sample_raw_snapshot(), now=NOW)

        def fake_request(url, **_kwargs):
            if url.endswith("/manifest.json"):
                return manifest
            if url.endswith("/weather.json"):
                return envelopes["weather"]
            if url.endswith("/nasa.json"):
                return {"metadata": {"status": "invalid"}, "data": {}}
            raise TimeoutError("not found")

        with tempfile.TemporaryDirectory() as tmpdir, \
             patch("src.web_pipeline.fetch_previous.request_json", side_effect=fake_request):
            saved = fetch_previous_snapshots("https://salman0h.github.io/telegram_daily_bot/data", tmpdir)
            self.assertEqual(saved, 1)
            self.assertTrue((Path(tmpdir) / "weather.json").is_file())
            self.assertFalse((Path(tmpdir) / "nasa.json").is_file())


if __name__ == "__main__":
    unittest.main()
