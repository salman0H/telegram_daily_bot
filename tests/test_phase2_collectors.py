"""Offline unit tests for Phase 2 collectors and extended web pipeline schemas."""
from datetime import datetime, timezone
import unittest
from unittest.mock import patch

from src import dev_desk, games, jobs, media_hub, sources, telegram_channels, youtube
from src.web_pipeline import enricher, exporter, schemas


class YouTubeCollectorTests(unittest.TestCase):
    def test_parse_channel_feed_extracts_recent_video_and_filters_old(self):
        now = datetime(2026, 12, 7, 12, 0, tzinfo=timezone.utc)
        xml_feed = b"""<?xml version="1.0" encoding="UTF-8"?>
        <feed xmlns:yt="http://www.youtube.com/xml/schemas/2015"
              xmlns:media="http://search.yahoo.com/mrss/"
              xmlns="http://www.w3.org/2005/Atom">
          <entry>
            <yt:videoId>abc123XYZ90</yt:videoId>
            <title>React 19 Compiler Deep Dive</title>
            <link rel="alternate" href="https://www.youtube.com/watch?v=abc123XYZ90"/>
            <published>2026-12-07T06:00:00+00:00</published>
            <media:group>
              <media:description>Learn how the React compiler optimizes renders automatically.</media:description>
              <media:thumbnail url="https://i.ytimg.com/vi/abc123XYZ90/hqdefault.jpg"/>
              <media:community><media:statistics views="42000"/></media:community>
            </media:group>
          </entry>
          <entry>
            <yt:videoId>short999XYZ</yt:videoId>
            <title>Quick Tip #shorts</title>
            <link rel="alternate" href="https://www.youtube.com/shorts/short999XYZ"/>
            <published>2026-12-07T08:00:00+00:00</published>
          </entry>
          <entry>
            <yt:videoId>old999XYZ90</yt:videoId>
            <title>Very Old Video</title>
            <link rel="alternate" href="https://www.youtube.com/watch?v=old999XYZ90"/>
            <published>2026-11-01T06:00:00+00:00</published>
          </entry>
        </feed>"""
        channel = {"handle": "@Fireship", "name": "Fireship", "channel_id": "UCsBjURrPoezykLs9EqgamOA", "category": "tech_ai"}
        items = youtube.parse_channel_feed(xml_feed, channel, now=now)
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["id"], "abc123XYZ90")
        self.assertTrue(items[0]["is_new_today"])
        self.assertEqual(items[0]["views"], 42000)


class TelegramChannelsTests(unittest.TestCase):
    def test_parse_channel_html_keeps_real_post_and_filters_ads(self):
        now = datetime(2026, 12, 7, 12, 0, tzinfo=timezone.utc)
        sample_html = """
        <div class="tgme_widget_message_wrap">
          <div class="tgme_widget_message" data-post="jadivarlog/101">
            <div class="tgme_widget_message_text">انتشار نسخه جدید کرنل لینوکس با بهبود عملکرد برای درایورهای شبکه و حافظه</div>
            <time datetime="2026-12-07T09:00:00+00:00"></time>
            <span class="tgme_widget_message_views">12.4K</span>
          </div>
        </div>
        <div class="tgme_widget_message_wrap">
          <div class="tgme_widget_message" data-post="jadivarlog/103">
            <div class="tgme_widget_message_text">انتشار نسخه جدید کرنل لینوکس با بهبود عملکرد برای درایورهای شبکه و حافظه</div>
            <time datetime="2026-12-07T08:30:00+00:00"></time>
          </div>
        </div>
        <div class="tgme_widget_message_wrap">
          <div class="tgme_widget_message" data-post="jadivarlog/102">
            <div class="tgme_widget_message_text">#تبلیغات فروش ویژه فیلترشکن با کد تخفیف ۵۰ درصدی</div>
            <time datetime="2026-12-07T10:00:00+00:00"></time>
          </div>
        </div>
        """
        channel = {"username": "jadivarlog", "name": "جادی", "category": "dev"}
        posts = telegram_channels.parse_channel_html(sample_html, channel, now=now)
        self.assertEqual(len(posts), 1)
        self.assertEqual(posts[0]["id"], "jadivarlog-101")
        self.assertEqual(posts[0]["views"], "12.4K")


class JobsCollectorTests(unittest.TestCase):
    def test_score_job_and_parse_jobinja_html(self):
        profile = sources.load_career_profile()
        score_good, skills = jobs.score_job(
            "Frontend Engineer (React & TypeScript)",
            "Remote Tailwind TanStack Query Vite",
            "مشهد",
            profile,
        )
        self.assertGreaterEqual(score_good, 80)
        self.assertIn("React", skills)
        self.assertIn("TypeScript", skills)

        score_bad, _ = jobs.score_job("Senior PHP WordPress Developer", "Laravel MySQL", "تهران", profile)
        self.assertEqual(score_bad, 0)

        sample_html = """
        <li class="o-listView__item">
          <a class="c-jobListView__titleLink" href="https://jobinja.ir/companies/acme/jobs/123">React Frontend Developer</a>
          <li class="c-jobListView__metaItem">Acme Tech</li>
          <li class="c-jobListView__metaItem">مشهد، خراسان رضوی</li>
          <li class="c-jobListView__metaItem">تمام‌وقت</li>
        </li>
        """
        parsed = jobs.parse_jobinja_html(sample_html)
        self.assertEqual(len(parsed), 1)
        self.assertEqual(parsed[0]["company"], "Acme Tech")


class DevDeskGamesMediaTests(unittest.TestCase):
    def test_dev_desk_games_media_and_web_pipeline_validation(self):
        now = datetime(2026, 12, 7, 12, 0, tzinfo=timezone.utc)
        raw_snapshot = {
            "collected_at": now.isoformat(),
            "local_stamp": "دوشنبه ۱۶ آذر ۱۴۰۵ · ۱۲:۰۰",
            "timezone": "Asia/Tehran",
            "sections": {
                "youtube": {
                    "channels_checked": 37,
                    "new_today_count": 1,
                    "categories": ["tech_ai"],
                    "items": [{
                        "id": "abc123XYZ90",
                        "title": "React 19 Compiler",
                        "description": "Deep dive",
                        "url": "https://www.youtube.com/watch?v=abc123XYZ90",
                        "thumbnail_url": "https://i.ytimg.com/vi/abc123XYZ90/hqdefault.jpg",
                        "channel_name": "Fireship",
                        "channel_handle": "@Fireship",
                        "category": "tech_ai",
                        "published_at": now.isoformat(),
                        "is_new_today": True,
                        "views": 1000,
                    }],
                },
                "telegram": {
                    "channels_checked": 18,
                    "categories": ["dev"],
                    "items": [{
                        "id": "jadivarlog-101",
                        "username": "jadivarlog",
                        "channel_name": "جادی",
                        "category": "dev",
                        "title": "کرنل لینوکس",
                        "text": "انتشار نسخه جدید کرنل لینوکس با بهبودهای شبکه و امنیت",
                        "url": "https://t.me/jadivarlog/101",
                        "image_url": "",
                        "views": "10K",
                        "published_at": now.isoformat(),
                    }],
                },
                "dev_desk": {
                    "github_repos": [{
                        "name": "awesome-ui",
                        "full_name": "org/awesome-ui",
                        "description": "Fast React UI toolkit",
                        "url": "https://github.com/org/awesome-ui",
                        "stars": 850,
                        "language": "TypeScript",
                        "topics": ["react"],
                        "created_at": now.isoformat(),
                    }],
                    "hf_models": [{
                        "id": "org/model-v1",
                        "pipeline_tag": "text-generation",
                        "likes": 120,
                        "downloads": 5000,
                        "url": "https://huggingface.co/org/model-v1",
                    }],
                    "hf_papers": [{
                        "id": "2612.00001",
                        "title": "Fast Local LLMs",
                        "summary": "Efficient quantization.",
                        "upvotes": 42,
                        "published_at": now.isoformat(),
                        "url": "https://huggingface.co/papers/2612.00001",
                    }],
                },
                "jobs": {
                    "candidate_headline": "Frontend Developer | React & TypeScript",
                    "preferred_locations": ["Mashhad", "Remote"],
                    "jobs": [{
                        "title": "React Developer",
                        "company": "Acme",
                        "location": "مشهد",
                        "summary": "React + TypeScript",
                        "url": "https://jobinja.ir/companies/acme/jobs/1",
                        "source": "Jobinja",
                        "match_score": 88,
                        "matched_skills": ["React", "TypeScript"],
                    }],
                    "search_links": [{
                        "id": "linkedin_iran",
                        "name": "LinkedIn Iran",
                        "provider": "linkedin",
                        "url": "https://www.linkedin.com/jobs/search/?keywords=React",
                    }],
                },
                "games": {
                    "epic_free": [{
                        "title": "Indie Space Quest",
                        "description": "Free this week",
                        "platform": "Epic Games Store",
                        "status": "free_now",
                        "worth": "Free",
                        "image_url": "https://cdn.example.com/game.jpg",
                        "url": "https://store.epicgames.com/en-US/p/indie-space",
                    }],
                    "giveaways": [],
                },
                "media_hub": {
                    "books": [{
                        "title": "Dune",
                        "author": "Frank Herbert",
                        "year": 1965,
                        "cover_url": "https://covers.openlibrary.org/b/id/123-M.jpg",
                        "url": "https://openlibrary.org/works/OL1W",
                        "source": "Open Library",
                    }],
                    "movies": [],
                    "series": [],
                    "daily_poem": {
                        "poet": "سعدی",
                        "title": "سعدی » دیوان اشعار » غزلیات » غزل ۱",
                        "lines": ["اول دفتر به نام ایزد دانا", "صانع پروردگار حی توانا"],
                        "source": "گنجور",
                        "source_url": "https://ganjoor.net/saadi/divan/ghazals/sh1",
                    },
                },
            },
        }
        with patch.object(enricher, "_call_groq_web", return_value=None):
            manifest, envelopes = exporter.build_web_snapshot(raw_snapshot, now=now)
        for sec in ("youtube", "telegram", "dev_desk", "jobs", "games", "media_hub"):
            self.assertEqual(manifest["sections"][sec]["status"], "valid", f"{sec} should be valid")
            ok, errs = schemas.validate_section_envelope(sec, envelopes[sec])
            self.assertTrue(ok, f"{sec} errors: {errs}")

    def test_persian_news_skips_groq_translation(self):
        raw_news = {
            "فناوری ایران": [{
                "title": "رونمایی از مدل جدید هوش مصنوعی",
                "summary": "خلاصه خبر فارسی از دیجیاتو",
                "link": "https://digiato.com/article/123",
                "source": "دیجیاتو",
                "lang": "fa",
                "published_at": "2026-12-07T08:00:00+00:00",
                "image_url": "",
            }],
        }
        with patch.object(enricher, "_call_groq_web") as mock_groq:
            news_out, _ = enricher.enrich_news_and_hn(raw_news, [])
        mock_groq.assert_not_called()
        self.assertEqual(len(news_out), 1)
        self.assertEqual(news_out[0]["title"], "رونمایی از مدل جدید هوش مصنوعی")
        self.assertEqual(news_out[0]["lang"], "fa")

    def test_export_markets_only_writes_valid_envelope_without_full_site_build(self):
        import json
        from pathlib import Path
        import tempfile
        from src.web_pipeline import update_markets

        sample = {
            "source": "TGJU · CoinGecko",
            "items": [{
                "id": "usd", "name": "دلار آزاد", "unit": "تومان", "price": 292500,
                "change_pct": -0.5, "direction": "down", "updated_jalali": "1405/09/15",
                "history": [{"date": "1405/09/15", "value": 292500}], "source": "TGJU",
            }],
            "crypto": [{
                "id": "btc", "name": "بیت‌کوین (BTC)", "unit": "دلار", "price": 47500,
                "change_pct": 2.4, "direction": "up", "updated_jalali": "۷ روز اخیر",
                "history": [{"date": "D1", "value": 46000}, {"date": "D2", "value": 47500}], "source": "CoinGecko",
            }],
        }
        with tempfile.TemporaryDirectory() as tmp, \
             patch("src.web_pipeline.update_markets.markets.get_markets_data", return_value=sample):
            out = Path(tmp) / "markets.json"
            ok_written = update_markets.export_markets_only(out)
            self.assertTrue(ok_written)
            env = json.loads(out.read_text(encoding="utf-8"))
            valid, errs = schemas.validate_section_envelope("markets", env)
            self.assertTrue(valid, errs)
            self.assertEqual(len(env["data"]["crypto"]), 1)


if __name__ == "__main__":
    unittest.main()
