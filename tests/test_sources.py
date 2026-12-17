"""Offline tests for editable data/ JSON config loaders."""
import json
from pathlib import Path
import tempfile
import unittest

from src import sources


class SourcesConfigTests(unittest.TestCase):
    def test_committed_sources_json_loads_feeds_telegram_docs_and_subreddits(self):
        feeds = sources.load_news_feeds()
        self.assertIn("علم و فناوری", feeds)
        self.assertIn("فناوری ایران", feeds)
        self.assertIn("اخبار ایران", feeds)
        self.assertGreaterEqual(len(feeds), 6)

        specs = sources.load_news_feed_specs()
        fa_specs = [s for s in specs if s["lang"] == "fa"]
        en_specs = [s for s in specs if s["lang"] == "en"]
        self.assertGreaterEqual(len(fa_specs), 6)
        self.assertGreaterEqual(len(en_specs), 4)
        digiato = next(s for s in fa_specs if s["source"] == "دیجیاتو")
        self.assertIn("/promoted/", digiato["exclude_url_patterns"])

        json_feeds = sources.load_json_news_feeds()
        self.assertTrue(any(f["id"] == "zoomit" for f in json_feeds))

        tg = sources.load_telegram_channels()
        self.assertEqual(len(tg), 18)
        usernames = {c["username"] for c in tg}
        self.assertIn("hiringmashhad", usernames)
        self.assertIn("jadivarlog", usernames)

        docs = sources.load_knowledge_docs()
        self.assertEqual(len(docs), 4)

        subs = sources.load_meme_subreddits()
        self.assertIn("ProgrammerHumor", subs)

    def test_committed_youtube_channels_json_loads_curated_and_full_db(self):
        enabled = sources.load_youtube_channels(enabled_only=True)
        self.assertGreater(len(enabled), 0)
        for ch in enabled:
            self.assertTrue(ch["channel_id"].startswith("UC"), f"Missing UC id for {ch['handle']}")
            self.assertEqual(len(ch["channel_id"]), 24)
        handles = {c["handle"] for c in enabled}
        for must_have in ("@JadiMirmirani", "@Biophilia2023", "@cherrycommentary", "@HardwareHaven", "@LocomotivePodcast"):
            self.assertIn(must_have, handles)

        all_channels = sources.load_youtube_channels(enabled_only=False)
        self.assertGreater(len(all_channels), 900)

    def test_committed_career_profile_loads_skills_and_boards(self):
        profile = sources.load_career_profile()
        self.assertEqual(profile["candidate"]["name"], "Seyed Salman Hashemi")
        self.assertIn("React", profile["core_skills"])
        self.assertIn("TypeScript", profile["core_skills"])
        self.assertGreaterEqual(len(profile["job_boards"]), 4)
        providers = {b["provider"] for b in profile["job_boards"]}
        self.assertTrue({"jobinja", "jobvision", "linkedin"}.issubset(providers))

    def test_disabled_entries_and_unsafe_values_are_filtered(self):
        sample = {
            "version": 2,
            "news_feeds": [
                {"category": "تست", "source": "Good", "url": "https://example.org/rss.xml", "lang": "fa", "enabled": True},
                {"category": "تست", "source": "Off", "url": "https://example.org/off.xml", "enabled": False},
                {"category": "تست", "source": "Bad", "url": "javascript:alert(1)", "enabled": True},
            ],
            "telegram_channels": [
                {"username": "@valid_chan", "name": "Valid", "category": "dev", "enabled": True},
                {"username": "off_chan", "name": "Off", "category": "dev", "enabled": False},
                {"username": "../bad", "name": "Bad", "category": "dev", "enabled": True},
            ],
            "knowledge_docs": [
                {"id": "d1", "domain": "تست", "doc_id": "abc", "pattern": "^(.*)$", "enabled": True},
                {"id": "d2", "domain": "خاموش", "doc_id": "xyz", "pattern": "^(.*)$", "enabled": False},
            ],
            "meme_subreddits": ["valid_sub", "bad/sub", "../hack"],
        }
        yt_sample = {
            "version": 1,
            "channels": [
                {"handle": "@GoodYT", "channel_id": "UCsBjURrPoezykLs9EqgamOA", "category": "tech_ai", "enabled": True},
                {"handle": "@BadIdYT", "channel_id": "INVALID_ID", "category": "tech_ai", "enabled": True},
                {"handle": "@OffYT", "channel_id": "UC29ju8bIPH5as8OGnQzwJyA", "category": "tech_ai", "enabled": False},
            ],
        }
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "sources.json"
            path.write_text(json.dumps(sample, ensure_ascii=False), encoding="utf-8")
            feeds = sources.load_news_feeds(path)
            self.assertEqual(feeds, {"تست": [("Good", "https://example.org/rss.xml")]})
            tg = sources.load_telegram_channels(path)
            self.assertEqual([c["username"] for c in tg], ["valid_chan"])
            docs = sources.load_knowledge_docs(path)
            self.assertEqual([d["id"] for d in docs], ["d1"])
            subs = sources.load_meme_subreddits(path)
            self.assertEqual(subs, ["valid_sub"])

            yt_path = Path(tmp) / "youtube_channels.json"
            yt_path.write_text(json.dumps(yt_sample, ensure_ascii=False), encoding="utf-8")
            yt_enabled = sources.load_youtube_channels(yt_path, enabled_only=True)
            self.assertEqual(len(yt_enabled), 2)
            self.assertEqual(yt_enabled[0]["channel_id"], "UCsBjURrPoezykLs9EqgamOA")
            self.assertEqual(yt_enabled[1]["channel_id"], "")


if __name__ == "__main__":
    unittest.main()
