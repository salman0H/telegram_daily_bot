"""Offline tests for src/fun.py: SFW meme filtering, XKCD, Useless Facts, JokeAPI, Telegram card."""
from datetime import datetime
import unittest
from unittest.mock import patch

from src import config, fun

NOW_EVEN = datetime(2026, 12, 4, 7, 0, tzinfo=config.LOCAL_TZ)  # ordinal % 2 == 0 -> prefers meme
NOW_ODD = datetime(2026, 12, 5, 7, 0, tzinfo=config.LOCAL_TZ)   # ordinal % 2 == 1 -> prefers xkcd


class FunCollectorTests(unittest.TestCase):
    def test_memes_filters_nsfw_spoiler_duplicates_and_non_images(self):
        payload = {
            "memes": [
                {"title": "NSFW one", "url": "https://i.redd.it/a.jpg", "nsfw": True, "spoiler": False, "ups": 100},
                {"title": "Spoiler one", "url": "https://i.redd.it/b.png", "nsfw": False, "spoiler": True, "ups": 100},
                {"title": "Video url", "url": "https://v.redd.it/video", "nsfw": False, "spoiler": False, "ups": 100},
                {"title": "Clean meme 1", "url": "https://i.redd.it/good1.jpg", "postLink": "https://redd.it/1",
                 "subreddit": "ProgrammerHumor", "author": "dev", "nsfw": False, "spoiler": False, "ups": 420},
                {"title": "Duplicate url", "url": "https://i.redd.it/good1.jpg", "nsfw": False, "spoiler": False, "ups": 50},
                {"title": "Clean meme 2", "url": "https://i.redd.it/good2.png", "postLink": "https://redd.it/2",
                 "subreddit": "ProgrammerHumor", "author": "dev2", "nsfw": False, "spoiler": False, "ups": 99},
            ]
        }
        with patch("src.fun.request_json", return_value=payload):
            memes = fun.get_memes(count=3, subreddits=["ProgrammerHumor"])
        self.assertEqual(len(memes), 2)
        self.assertEqual(memes[0]["title"], "Clean meme 1")
        self.assertEqual(memes[0]["ups"], 420)
        self.assertEqual(memes[1]["image_url"], "https://i.redd.it/good2.png")

    def test_memes_falls_back_to_apileague_when_key_configured(self):
        league_resp = {"url": "https://example.org/meme.jpg", "description": "Fallback meme"}
        with patch("src.fun.request_json", side_effect=[TimeoutError("meme-api down"), league_resp]), \
             patch.object(config, "API_LEAGUE_KEY", "test-key"):
            memes = fun.get_memes(count=1, subreddits=["memes"])
        self.assertEqual(len(memes), 1)
        self.assertEqual(memes[0]["source"], "API League")
        self.assertEqual(memes[0]["image_url"], "https://example.org/meme.jpg")

    def test_xkcd_validates_and_formats(self):
        xkcd_resp = {
            "num": 3000,
            "safe_title": "Standards",
            "img": "https://imgs.xkcd.com/comics/standards.png",
            "alt": "Fortunately, the charging one has been solved.",
            "year": "2026",
            "month": "12",
            "day": "5",
        }
        with patch("src.fun.request_json", return_value=xkcd_resp):
            comic = fun.get_xkcd()
        self.assertIsNotNone(comic)
        self.assertEqual(comic["num"], 3000)
        self.assertEqual(comic["date"], "2026-12-05")
        self.assertEqual(comic["source_url"], "https://xkcd.com/3000/")

    def test_useless_fact_extracts_fields(self):
        fact_resp = {
            "id": "abc123",
            "text": "Honey never spoils.",
            "source": "djtech.net",
            "source_url": "https://example.org/fact",
            "permalink": "https://uselessfacts.jsph.pl/api/v2/facts/abc123",
        }
        with patch("src.fun.request_json", return_value=fact_resp):
            fact = fun.get_useless_fact()
        self.assertEqual(fact["text"], "Honey never spoils.")
        self.assertEqual(fact["source"], "djtech.net")

    def test_jokes_filters_unsafe_and_supports_single_and_twopart(self):
        joke_resp = {
            "error": False,
            "jokes": [
                {"id": 1, "type": "single", "category": "Programming", "joke": "There are 10 types of people.", "safe": True},
                {"id": 2, "type": "twopart", "category": "Programming", "setup": "Why dark mode?", "delivery": "Light attracts bugs.", "safe": True},
                {"id": 3, "type": "single", "category": "Dark", "joke": "Unsafe joke", "safe": False},
            ],
        }
        with patch("src.fun.request_json", return_value=joke_resp):
            jokes = fun.get_jokes(amount=3)
        self.assertEqual(len(jokes), 2)
        self.assertEqual(jokes[0]["type"], "single")
        self.assertEqual(jokes[1]["setup"], "Why dark mode?")
        self.assertEqual(jokes[1]["delivery"], "Light attracts bugs.")

    def test_disabled_flag_skips_all_fun_requests(self):
        with patch.object(config, "ENABLE_FUN", False), \
             patch("src.fun.request_json", side_effect=AssertionError("Should not call network")):
            self.assertEqual(fun.get_memes(), [])
            self.assertIsNone(fun.get_xkcd())
            self.assertIsNone(fun.get_useless_fact())
            self.assertEqual(fun.get_jokes(), [])
            self.assertIsNone(fun.get_fun_data())
            self.assertIsNone(fun.get_telegram_card())

    def test_telegram_fun_card_alternates_meme_and_xkcd(self):
        sample = {
            "memes": [{"title": "Funny Meme", "image_url": "https://i.redd.it/m.jpg",
                       "post_url": "https://redd.it/1", "subreddit": "memes", "source": "meme-api.com (Reddit)"}],
            "xkcd": {"num": 123, "title": "Comic", "image_url": "https://imgs.xkcd.com/c.png",
                     "alt": "Alt text", "source_url": "https://xkcd.com/123/"},
        }
        even_card = fun.format_telegram_fun_card(sample, now=NOW_EVEN)
        odd_card = fun.format_telegram_fun_card(sample, now=NOW_ODD)
        self.assertIn("میم روز", even_card["text"])
        self.assertEqual(even_card["image_url"], "https://i.redd.it/m.jpg")
        self.assertIn("XKCD #123", odd_card["text"])
        self.assertEqual(odd_card["image_url"], "https://imgs.xkcd.com/c.png")

    def test_build_report_includes_fun_card_at_end(self):
        from src import main
        with patch("src.main.weather.get_mashhad_weather", return_value=None), \
             patch("src.main.news.get_diverse_news", return_value={}), \
             patch("src.main.nasa.get_card", return_value=None), \
             patch("src.main.hacker_news.get_stories", return_value=[]), \
             patch("src.main.sports.get_sports_results", return_value={}), \
             patch("src.main.song.get_trending_song", return_value=None), \
             patch("src.main.song.get_apple_music_cards", return_value=[]), \
             patch("src.main.song.get_new_music_cards", return_value=[]), \
             patch("src.main.writer.generate_daily_insight", return_value=None), \
             patch("src.main.vocabulary.get_vocabulary_cards", return_value=[]), \
             patch("src.main.persian_content.get_calendar_card", return_value=None), \
             patch("src.main.persian_content.get_poetry_card", return_value=None), \
             patch("src.main.fun.get_telegram_card", return_value={"text": "🎲 **زنگ تفریح**", "image_url": "https://i.redd.it/m.jpg"}):
            report, _ = main.build_report()
        self.assertEqual(report["messages"][-1]["text"], "🎲 **زنگ تفریح**")
        self.assertEqual(report["messages"][-1]["image_url"], "https://i.redd.it/m.jpg")


if __name__ == "__main__":
    unittest.main()
