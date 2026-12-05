import logging
from datetime import datetime
from urllib.parse import urlencode
from src import config
from src.http_client import request_json

LOGGER = logging.getLogger(__name__)


def get_weather_data():
    """Return structured current conditions and upcoming 3-hour forecast slots."""
    if not config.OPENWEATHER_API_KEY:
        LOGGER.info("Weather skipped: OPENWEATHER_API_KEY is not configured")
        return None
    query = urlencode({"lat": config.MASHHAD_LAT, "lon": config.MASHHAD_LON,
                       "units": "metric", "lang": "fa", "appid": config.OPENWEATHER_API_KEY})
    base = "https://api.openweathermap.org/data/2.5/"
    try:
        current = request_json(f"{base}weather?{query}")
        weather_entry = (current.get("weather") or [{}])[0]
        info = {
            "city": config.CITY_NAME,
            "timezone": config.TIMEZONE,
            "source": "OpenWeather",
            "current": {
                "temp": float(current["main"]["temp"]),
                "feels_like": current["main"].get("feels_like"),
                "humidity": int(current["main"]["humidity"]),
                "description": weather_entry["description"],
                "icon": weather_entry.get("icon", ""),
                "wind_speed": float(current["wind"]["speed"]),
            },
            "forecast": [],
        }
    except Exception as exc:
        LOGGER.warning("Current weather unavailable (%s)", type(exc).__name__)
        return None
    try:
        forecast = request_json(f"{base}forecast?{query}")
        now = datetime.now(config.LOCAL_TZ)
        for item in forecast.get("list", []):
            local = datetime.fromtimestamp(item["dt"], config.LOCAL_TZ)
            if local <= now:
                continue
            slot_weather = (item.get("weather") or [{}])[0]
            info["forecast"].append({
                "timestamp": local.isoformat(),
                "local_time": f"{local:%m/%d، %H:%M}",
                "temp": float(item["main"]["temp"]),
                "description": slot_weather["description"],
                "icon": slot_weather.get("icon", ""),
            })
            if len(info["forecast"]) == 4:
                break
    except Exception as exc:
        LOGGER.warning("Weather forecast unavailable (%s)", type(exc).__name__)
    return info


def get_mashhad_weather():
    """Telegram-compatible weather dict with formatted forecast lines."""
    data = get_weather_data()
    if not data:
        return None
    return {
        "current": {
            "temp": data["current"]["temp"],
            "feels_like": data["current"]["feels_like"],
            "humidity": data["current"]["humidity"],
            "description": data["current"]["description"],
            "wind_speed": data["current"]["wind_speed"],
        },
        "forecast": [
            f"{slot['local_time']} · {slot['temp']:g}°C · {slot['description']}"
            for slot in data["forecast"]
        ],
    }
