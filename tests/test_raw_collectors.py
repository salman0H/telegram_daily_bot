"""Offline tests for structured raw collectors and collect_raw_snapshot()."""
from datetime import datetime, timedelta, timezone
import unittest
from unittest.mock import patch

from src import config, main, nasa, persian_content, song, sports, vocabulary, weather, writer

NOW = datetime(2026, 12, 5, 7, 0, tzinfo=config.LOCAL_TZ)


class RawCollectorsTests(unittest.TestCase):
    def test_weather_data_includes_structured_forecast_and_icon(self):
        future_ts = int((datetime.now(config.LOCAL_TZ) + timedelta(hours=3)).timestamp())
        current = {
            "main": {"temp": 14.5, "feels_like": 13.0, "humidity": 42},
            "weather": [{"description": "آسمان صاف", "icon": "01d"}],
            "wind": {"speed": 3.2},
        }
        forecast = {
            "list": [
                {"dt": future_ts, "main": {"temp": 16.0}, "weather": [{"description": "کمی ابری", "icon": "02d"}]}
            ]
        }
        with patch.object(config, "OPENWEATHER_API_KEY", "key"), \
             patch("src.weather.request_json", side_effect=[current, forecast]):
            data = weather.get_weather_data()
        self.assertEqual(data["current"]["icon"], "01d")
        self.assertEqual(len(data["forecast"]), 1)
        self.assertEqual(data["forecast"][0]["temp"], 16.0)
        self.assertEqual(data["forecast"][0]["icon"], "02d")

    def test_sports_data_returns_structured_matches(self):
        kickoff = (NOW - timedelta(days=1)).astimezone(timezone.utc).isoformat()
        payload = {
            "summaries": [{
                "sport_event": {
                    "id": "sr:match:1",
                    "start_time": kickoff,
                    "sport_event_context": {"competition": {"name": "Premier League"}},
                    "competitors": [
                        {"qualifier": "home", "name": "Arsenal"},
                        {"qualifier": "away", "name": "Chelsea"},
                    ],
                },
                "sport_event_status": {"status": "closed", "home_score": 2, "away_score": 1},
            }]
        }
        with patch.object(config, "SPORTRADAR_SOCCER_API_KEY", "key"), \
             patch.object(config, "SPORTRADAR_BASKETBALL_API_KEY", ""), \
             patch("src.sports.request_json", return_value=payload):
            data = sports.get_sports_data(NOW)
        self.assertEqual(len(data["فوتبال"]), 1)
        match = data["فوتبال"][0]
        self.assertEqual(match["home"], "Arsenal")
        self.assertEqual(match["away"], "Chelsea")
        self.assertEqual(match["home_score"], 2)
        self.assertEqual(match["competition"], "Premier League")

    def test_nasa_raw_apod_does_not_call_groq(self):
        today = datetime.now(timezone.utc).date().isoformat()
        apod = {
            "date": today,
            "title": "Andromeda",
            "explanation": "A spiral galaxy.",
            "media_type": "image",
            "url": "https://apod.nasa.gov/apod/image/andromeda.jpg",
            "hdurl": "https://apod.nasa.gov/apod/image/andromeda_hd.jpg",
            "copyright": "NASA",
        }
        with patch("src.nasa._load_item", return_value=apod), \
             patch("src.writer._call_groq", side_effect=AssertionError("Raw APOD must not invoke Groq")):
            raw = nasa.get_raw_apod()
        self.assertEqual(raw["title"], "Andromeda")
        self.assertEqual(raw["hd_url"], apod["hdurl"])

    def test_persian_calendar_and_poetry_raw_data(self):
        cal_payload = {"is_holiday": True, "events": [{"description": "مناسبت نمونه"}]}
        with patch("src.persian_content.request_json", return_value=cal_payload):
            cal = persian_content.get_calendar_data(NOW)
            window = persian_content.get_calendar_window(NOW, days=3)
        self.assertTrue(cal["available"])
        self.assertTrue(cal["is_holiday"])
        self.assertEqual(cal["events"], ["مناسبت نمونه"])
        self.assertEqual(len(window["days"]), 3)
        self.assertIn("2026-12-05", window["days"])
        self.assertIn("2026-12-07", window["days"])

        expected_path = persian_content.daily_hafez_path(NOW)
        poem_payload = {
            "poem": {
                "fullTitle": "حافظ » غزلیات » غزل شماره ۱",
                "fullUrl": expected_path,
                "plainText": "الا یا ایها الساقی ادر کاسا و ناولها\nکه عشق آسان نمود اول ولی افتاد مشکل‌ها",
                "poemSummary": "خلاصهٔ گنجور",
            }
        }
        with patch("src.persian_content.request_json", return_value=poem_payload), \
             patch("src.persian_content.explain_hafez", side_effect=AssertionError("Raw poetry must not call explain_hafez")):
            poem = persian_content.get_poetry_data(NOW)
        self.assertEqual(len(poem["couplets"]), 1)
        self.assertEqual(len(poem["couplets"][0]), 2)

    def test_vocabulary_and_insights_raw_data(self):
        with patch("src.vocabulary.dictionary_details", return_value={"ipa": "/tɛst/", "audio": "https://example.org/a.mp3"}):
            vocab = vocabulary.get_vocabulary_data(NOW)
        self.assertEqual(len(vocab), config.VOCABULARY_PER_DAY)
        self.assertIn("word", vocab[0])
        self.assertIn("translation", vocab[0])

        raw_insights = writer.select_daily_insights(NOW)
        self.assertEqual(len(raw_insights), 2)
        self.assertEqual(raw_insights[0]["id"], "k1")

    def test_song_raw_data(self):
        itunes_payload = {
            "feed": {
                "updated": {"label": "2026-12-05"},
                "entry": [{
                    "im:name": {"label": "Track A"},
                    "im:artist": {"label": "Artist A"},
                    "id": {"label": "https://music.apple.com/track/1"},
                    "im:image": [{"label": "https://is1-ssl.mzstatic.com/100x100.jpg", "attributes": {"height": "100"}}],
                }],
            }
        }
        with patch("src.song.request_json", return_value=itunes_payload):
            chart = song.get_apple_music_data()
        self.assertEqual(len(chart), 1)
        self.assertEqual(chart[0]["rank"], 1)
        self.assertEqual(chart[0]["title"], "Track A")

    def test_collect_raw_snapshot_isolates_failures_and_deduplicates(self):
        with patch("src.main.weather.get_weather_data", side_effect=TimeoutError("weather down")), \
             patch("src.main.news.get_diverse_news", return_value={"علم": [{"link": "https://dup.example/1", "title": "T"}]}), \
             patch("src.main.hacker_news.get_stories", return_value=[
                 {"link": "https://dup.example/1", "title": "Dup"},
                 {"link": "https://unique.example/2", "title": "Unique"},
             ]), \
             patch("src.main.sports.get_sports_data", return_value={"فوتبال": [], "بسکتبال": []}), \
             patch("src.main.song.get_trending_song", return_value={"title": "S", "artist": "A", "link": "https://sp.example/1", "image_url": ""}), \
             patch("src.main.song.get_apple_music_data", return_value=[]), \
             patch("src.main.song.get_new_music_data", return_value=[
                 {"title": "S", "artist": "A", "link": "https://sp.example/1", "release_date": "2026-12-01", "image_url": ""},
                 {"title": "New", "artist": "B", "link": "https://it.example/2", "release_date": "2026-12-02", "image_url": ""},
             ]), \
             patch("src.main.nasa.get_raw_apod", return_value=None), \
             patch("src.main.writer.select_daily_insights", return_value=[]), \
             patch("src.main.vocabulary.get_vocabulary_data", return_value=[]), \
             patch("src.main.persian_content.get_calendar_window", return_value=None), \
             patch("src.main.persian_content.get_poetry_data", return_value=None), \
             patch("src.main.fun.get_fun_data", return_value={"memes": [], "xkcd": None, "fact": None, "jokes": []}):
            snap = main.collect_raw_snapshot(NOW)
        self.assertIsNone(snap["sections"]["weather"])
        self.assertEqual(len(snap["sections"]["hacker_news"]), 1)
        self.assertEqual(snap["sections"]["hacker_news"][0]["link"], "https://unique.example/2")
        self.assertEqual(len(snap["sections"]["new_releases"]), 1)
        self.assertEqual(snap["sections"]["new_releases"][0]["link"], "https://it.example/2")


if __name__ == "__main__":
    unittest.main()
