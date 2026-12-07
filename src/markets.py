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


def get_markets_data():
    """Collect USD, Gold 18K, Emami Coin, and Silver prices with multi-day history."""
    items = []
    for item_id, name, unit, slug, divisor in _INDICATORS:
        entry = _fetch_tgju_indicator(item_id, name, unit, slug, divisor)
        if entry:
            items.append(entry)
    if not items:
        return None
    return {
        "source": "شبکه اطلاع‌رسانی طلا و ارز (TGJU)",
        "items": items,
    }
