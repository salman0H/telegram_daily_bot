"""Lightweight standalone CLI to refresh ONLY markets.json without rebuilding the site."""
import argparse
from datetime import datetime
import json
import logging
from pathlib import Path
import shutil
import tempfile

from src import config, markets
from src.web_pipeline.exporter import _make_envelope
from src.web_pipeline.schemas import validate_section_envelope

LOGGER = logging.getLogger(__name__)


def export_markets_only(output_path, now=None):
    """Collect, validate, and atomically write markets.json. Returns True if updated."""
    now = now or datetime.now(config.LOCAL_TZ)
    raw = markets.get_markets_data()
    if not raw:
        LOGGER.warning("Markets data unavailable; skipping markets.json update.")
        return False

    ts = now.isoformat()
    envelope = _make_envelope("markets", raw, ts, ts)
    ok, errors = validate_section_envelope("markets", envelope)
    if not ok:
        LOGGER.warning("Markets snapshot rejected by validator: %s", "; ".join(errors))
        return False

    out = Path(output_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    payload = json.dumps(envelope, ensure_ascii=False, indent=2).encode("utf-8")

    with tempfile.NamedTemporaryFile(dir=str(out.parent), prefix="markets-", suffix=".tmp", delete=False) as tmp:
        tmp.write(payload)
        tmp_path = Path(tmp.name)
    shutil.move(str(tmp_path), str(out))
    LOGGER.info(
        "Exported markets.json (%d Iran items, %d crypto items)",
        len(raw.get("items") or []),
        len(raw.get("crypto") or []),
    )
    return True


def main():
    parser = argparse.ArgumentParser(description="Export only validated markets.json (TGJU + CoinGecko)")
    parser.add_argument("--output", required=True, help="Output path for markets.json")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    export_markets_only(args.output)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
