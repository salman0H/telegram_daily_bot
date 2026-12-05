"""Offline tests for editable data/sources.json loader."""
import json
from pathlib import Path
import tempfile
import unittest

from src import sources


class SourcesConfigTests(unittest.TestCase):
    def test_committed_sources_json_loads_feeds_docs_and_subreddits(self):
        feeds = sources.load_news_feeds()
        self.assertIn("علم و فناوری", feeds)
        self.assertGreaterEqual(len(feeds), 4)

        docs = sources.load_knowledge_docs()
        self.assertEqual(len(docs), 4)

        subs = sources.load_meme_subreddits()
        self.assertIn("ProgrammerHumor", subs)

    def test_disabled_entries_and_unsafe_urls_are_filtered(self):
        sample = {
            "version": 1,
            "news_feeds": [
                {"category": "تست", "source": "Good", "url": "https://example.org/rss.xml", "enabled": True},
                {"category": "تست", "source": "Off", "url": "https://example.org/off.xml", "enabled": False},
                {"category": "تست", "source": "Bad", "url": "javascript:alert(1)", "enabled": True},
            ],
            "knowledge_docs": [
                {"id": "d1", "domain": "تست", "doc_id": "abc", "pattern": "^(.*)$", "enabled": True},
                {"id": "d2", "domain": "خاموش", "doc_id": "xyz", "pattern": "^(.*)$", "enabled": False},
            ],
            "meme_subreddits": ["valid_sub", "bad/sub", "../hack"],
        }
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "sources.json"
            path.write_text(json.dumps(sample, ensure_ascii=False), encoding="utf-8")
            feeds = sources.load_news_feeds(path)
            self.assertEqual(feeds, {"تست": [("Good", "https://example.org/rss.xml")]})
            docs = sources.load_knowledge_docs(path)
            self.assertEqual([d["id"] for d in docs], ["d1"])
            subs = sources.load_meme_subreddits(path)
            self.assertEqual(subs, ["valid_sub"])


if __name__ == "__main__":
    unittest.main()
