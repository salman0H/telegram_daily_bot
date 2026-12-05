"""Offline tests for src/knowledge.py and data/knowledge_bank.json."""
from datetime import datetime, timedelta
import unittest

from src import config, knowledge, writer

NOW = datetime(2026, 12, 5, 7, 0, tzinfo=config.LOCAL_TZ)


class KnowledgeBankTests(unittest.TestCase):
    def test_committed_knowledge_bank_loads_all_four_domains(self):
        entries = knowledge.load_knowledge_bank()
        self.assertGreaterEqual(len(entries), 100)
        domains = {e["domain"] for e in entries}
        self.assertEqual(
            domains,
            {"تاریخ جهان", "فلسفه و تفکر انتقادی", "مهندسی فرانت‌اند", "گرامر انگلیسی"},
        )

    def test_select_daily_knowledge_picks_distinct_domains_and_rotates(self):
        day1 = knowledge.select_daily_knowledge(NOW, count=2)
        day2 = knowledge.select_daily_knowledge(NOW + timedelta(days=1), count=2)
        self.assertEqual(len(day1), 2)
        self.assertNotEqual(day1[0]["domain"], day1[1]["domain"])
        self.assertNotEqual(day1[0]["title"], day2[0]["title"])

    def test_writer_select_daily_insights_uses_knowledge_bank(self):
        selected = writer.select_daily_insights(NOW)
        self.assertEqual(len(selected), 2)
        self.assertIn("Google Docs", selected[0]["source"])


if __name__ == "__main__":
    unittest.main()
