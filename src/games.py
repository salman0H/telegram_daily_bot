"""Free games, Epic Games Store freebies, and giveaways (zero API key)."""
import logging

from src.http_client import request_json
from src.news import safe_url

LOGGER = logging.getLogger(__name__)


def get_epic_free_games(limit=6):
    """Fetch current & upcoming free games from Epic Games Store public JSON."""
    url = "https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=en-US&country=US&allowCountries=US"
    try:
        data = request_json(url, timeout=12, attempts=2)
        elements = (((data or {}).get("data") or {}).get("Catalog") or {}).get("searchStore", {}).get("elements") or []
        games = []
        for el in elements:
            if not isinstance(el, dict):
                continue
            title = str(el.get("title") or "").strip()[:180]
            promos = el.get("promotions") or {}
            active = promos.get("promotionalOffers") or []
            upcoming = promos.get("upcomingPromotionalOffers") or []
            if not title or (not active and not upcoming):
                continue
            is_free_now = bool(active)
            slug = el.get("productSlug") or el.get("urlSlug") or ""
            if not slug:
                mappings = ((el.get("catalogNs") or {}).get("mappings") or [])
                if mappings and isinstance(mappings[0], dict):
                    slug = mappings[0].get("pageSlug") or ""
            game_url = safe_url(f"https://store.epicgames.com/en-US/p/{slug}") if slug else "https://store.epicgames.com/en-US/free-games"
            image_url = ""
            for img in el.get("keyImages") or []:
                if isinstance(img, dict) and img.get("url"):
                    cand = safe_url(img["url"])
                    if cand:
                        image_url = cand
                        if img.get("type") in {"OfferImageWide", "DieselStoreFrontWide"}:
                            break
            games.append({
                "title": title,
                "description": str(el.get("description") or "").strip()[:260],
                "platform": "Epic Games Store",
                "status": "free_now" if is_free_now else "upcoming",
                "worth": "Free",
                "image_url": image_url,
                "url": game_url,
            })
            if len(games) >= limit:
                break
        return games
    except Exception as exc:
        LOGGER.warning("Epic free games unavailable (%s)", type(exc).__name__)
        return []


def get_gamerpower_giveaways(limit=8):
    """Fetch active free PC/Console game giveaways from GamerPower (zero API key)."""
    url = "https://www.gamerpower.com/api/giveaways?type=game&sort-by=popularity"
    try:
        data = request_json(url, timeout=12, attempts=2)
        if not isinstance(data, list):
            return []
        items = []
        for entry in data:
            if not isinstance(entry, dict):
                continue
            title = str(entry.get("title") or "").strip()[:180]
            game_url = safe_url(entry.get("open_giveaway_url") or entry.get("gamerpower_url") or "")
            if not title or not game_url:
                continue
            items.append({
                "title": title,
                "description": str(entry.get("description") or "").strip()[:260],
                "platform": str(entry.get("platforms") or "PC").strip()[:100],
                "status": "free_now",
                "worth": str(entry.get("worth") or "Free").strip()[:40],
                "end_date": str(entry.get("end_date") or "").strip()[:40],
                "image_url": safe_url(entry.get("thumbnail") or ""),
                "url": game_url,
            })
            if len(items) >= limit:
                break
        return items
    except Exception as exc:
        LOGGER.warning("GamerPower giveaways unavailable (%s)", type(exc).__name__)
        return []


def get_games_data():
    """Collect Epic Games freebies and GamerPower game giveaways."""
    epic = get_epic_free_games()
    giveaways = get_gamerpower_giveaways()
    if not epic and not giveaways:
        return None
    return {
        "epic_free": epic,
        "giveaways": giveaways,
    }
