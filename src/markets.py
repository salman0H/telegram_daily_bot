"""Collect Iran market rates (USD, Gold 18K, Emami Coin, Silver) with 10-day chart history (zero API key)."""
import logging
import re

from src.http_client import request_json

LOGGER = logging.getLogger(__name__)

_INDICATORS = (
    ("usd", "دلار آزاد", "تومان", "price_dollar_rl", 10.0),
    ("gold18", "طلای ۱۸ عیار", "تومان", "geram18", 10.0),
    ("coin", "سکه امامی", "تومان", "sekee", 10.0),
    ("silver", "انس جهانی نقره", "دلار", "silver", 1.0),
)

_NUM_RE = re.compile(r"[-+]?\d+(?:\.\d+)?")


def _parse_number(raw):
    text = str(raw or "").replace(",", "").strip()
    m = _NUM_RE.search(text)
    if not m:
        return None
    try:
        return float(m.group(0))
    except ValueError:
        return None


def _parse_change(raw_html):
    text = str(raw_html or "")
    val = _parse_number(text)
    if val is None:
        return 0.0, "flat"
    if 'class="low"' in text:
        return -abs(val), "down"
    if 'class="high"' in text:
        return abs(val), "up"
    return val, ("up" if val > 0 else "down" if val < 0 else "flat")


def _fetch_tgju_indicator(item_id, name, unit, slug, divisor, length=10):
    url = f"https://api.tgju.org/v1/market/indicator/summary-table-data/{slug}?length={length}"
    try:
        payload = request_json(
            url,
            headers={"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36"},
            timeout=10,
            attempts=2,
        )
        rows = payload.get("data") if isinstance(payload, dict) else None
        if not isinstance(rows, list) or not rows:
            return None

        history = []
        for row in reversed(rows):
            if not isinstance(row, list) or len(row) < 8:
                continue
            close_raw = _parse_number(row[3]) or _parse_number(row[0])
            if close_raw is None or close_raw <= 0:
                continue
            val = round(close_raw / divisor, 2 if divisor == 1.0 else 0)
            history.append({
                "date": str(row[7]).strip(),
                "value": val,
            })

        if not history:
            return None

        latest_row = rows[0]
        change_pct, direction = _parse_change(latest_row[5] if len(latest_row) > 5 else "")
        return {
            "id": item_id,
            "name": name,
            "unit": unit,
            "price": history[-1]["value"],
            "change_pct": round(change_pct, 2),
            "direction": direction,
            "updated_jalali": history[-1]["date"],
            "history": history,
            "source": "TGJU",
        }
    except Exception as exc:
        LOGGER.warning("Market indicator %s unavailable (%s)", slug, type(exc).__name__)
        return None


_CRYPTO_LABELS = {
    "bitcoin": ("btc", "بیت‌کوین (BTC)"),
    "ethereum": ("eth", "اتریوم (ETH)"),
    "solana": ("sol", "سولانا (SOL)"),
    "the-open-network": ("ton", "تون‌کوین (TON)"),
}


def get_crypto_markets():
    """Fetch top crypto prices & 7-day sparkline from CoinGecko free public API."""
    url = (
        "https://api.coingecko.com/api/v3/coins/markets"
        "?vs_currency=usd&ids=bitcoin,ethereum,solana,the-open-network"
        "&sparkline=true&price_change_percentage=24h"
    )
    try:
        data = request_json(
            url,
            headers={"User-Agent": "MorningBot/2.0"},
            timeout=12,
            attempts=2,
        )
        if not isinstance(data, list):
            return []
        crypto = []
        for coin in data:
            if not isinstance(coin, dict):
                continue
            cid = str(coin.get("id") or "")
            price = coin.get("current_price")
            if cid not in _CRYPTO_LABELS or not isinstance(price, (int, float)):
                continue
            short_id, label = _CRYPTO_LABELS[cid]
            pct = round(float(coin.get("price_change_percentage_24h") or 0.0), 2)
            direction = "up" if pct > 0 else "down" if pct < 0 else "flat"
            raw_spark = ((coin.get("sparkline_in_7d") or {}).get("price")) or []
            # Downsample 168 hourly points to ~14 crisp points for SVG rendering
            if len(raw_spark) > 14:
                step = max(1, len(raw_spark) // 14)
                sampled = raw_spark[::step][-14:]
            else:
                sampled = raw_spark
            history = [
                {"date": f"D{i + 1}", "value": round(float(v), 4 if price < 10 else 2)}
                for i, v in enumerate(sampled)
                if isinstance(v, (int, float))
            ]
            if not history:
                history = [{"date": "Now", "value": float(price)}]
            crypto.append({
                "id": short_id,
                "name": label,
                "unit": "دلار",
                "price": round(float(price), 3 if price < 10 else 2),
                "change_pct": pct,
                "direction": direction,
                "updated_jalali": "۷ روز اخیر",
                "history": history,
                "source": "CoinGecko",
            })
        return crypto
    except Exception as exc:
        LOGGER.warning("Crypto markets unavailable (%s)", type(exc).__name__)
        return []


def get_markets_data():
    """Collect Iran USD/Gold/Coin/Silver + top Crypto prices with sparkline history."""
    items = []
    for item_id, name, unit, slug, divisor in _INDICATORS:
        entry = _fetch_tgju_indicator(item_id, name, unit, slug, divisor)
        if entry:
            items.append(entry)
    crypto = get_crypto_markets()
    if not items and not crypto:
        return None
    return {
        "source": "TGJU · CoinGecko",
        "items": items,
        "crypto": crypto,
    }
