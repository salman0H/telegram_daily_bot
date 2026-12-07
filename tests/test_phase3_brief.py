"""Offline unit tests for Phase 3 compact Telegram digest and inline keyboard buttons."""
import json
import unittest
from unittest.mock import patch

from src import brief_formatter, config, telegram_sender
from tests.test_web_pipeline import _sample_raw_snapshot


class CompactBriefTests(unittest.TestCase):
    def test_compact_brief_produces_at_most_7_cards_and_hides_raw_website_url(self):
        secret_url = "https://example-dashboard.invalid/app"
        with patch.object(config, "WEBSITE_URL", secret_url):
            cards = brief_formatter.build_compact_messages(_sample_raw_snapshot())

        self.assertGreaterEqual(len(cards), 6)
        self.assertLessEqual(len(cards), 7)

        # Raw WEBSITE_URL must NOT appear in visible text of any card
        for card in cards:
            self.assertNotIn(secret_url, card["text"])

        # Final card must carry inline_keyboard buttons to the 4 rooms
        markup = cards[-1].get("reply_markup")
        self.assertIsNotNone(markup)
        urls = [btn["url"] for row in markup["inline_keyboard"] for btn in row]
        self.assertEqual(
            urls,
            [
                f"{secret_url}/#brief",
                f"{secret_url}/#dev",
                f"{secret_url}/#media",
                f"{secret_url}/#feeds",
            ],
        )

    def test_compact_brief_includes_youtube_thumbnail_and_job_match(self):
        with patch.object(config, "WEBSITE_URL", ""):
            cards = brief_formatter.build_compact_messages(_sample_raw_snapshot())
        yt_card = next(c for c in cards if "یوتیوب" in c["text"])
        self.assertIn("@Fireship", yt_card["text"])
        self.assertTrue(yt_card["image_url"].startswith("https://i.ytimg.com/"))

        dev_card = next(c for c in cards if "میز توسعه‌دهنده" in c["text"])
        self.assertIn("org/ui", dev_card["text"])
        self.assertIn("85٪ تطابق", dev_card["text"])
        self.assertNotIn("reply_markup", cards[-1])

    @patch.object(config, "TELEGRAM_USER_ID", "123")
    @patch.object(config, "TELEGRAM_CHANNEL_ID", "")
    @patch("src.telegram_sender._post", return_value={"ok": True})
    def test_send_illustrated_message_attaches_reply_markup_to_photo(self, post):
        kb = brief_formatter.build_dashboard_keyboard("https://example-dashboard.invalid")
        telegram_sender.send_illustrated_message(
            "کارت تستی",
            "https://example.org/pic.jpg",
            reply_markup=kb,
        )
        payload = json.loads(post.call_args.args[1])
        self.assertEqual(payload["reply_markup"], kb)


if __name__ == "__main__":
    unittest.main()
