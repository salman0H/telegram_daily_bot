"""Download previously deployed valid JSON snapshots from GitHub Pages for per-section fallback."""
import argparse
import json
import logging
from pathlib import Path
from src.http_client import request_json
from src.news import safe_url
from src.web_pipeline.schemas import SECTION_NAMES, validate_manifest, validate_section_envelope

LOGGER = logging.getLogger(__name__)


def fetch_previous_snapshots(base_url, output_dir):
    """Fetch manifest.json and valid section JSONs from base_url into output_dir.

    Never fails the pipeline if the site has not been deployed yet or is unreachable.
    """
    clean_base = safe_url((base_url or "").rstrip("/"))
    if not clean_base:
        return 0
    out = Path(output_dir)
    out.mkdir(parents=True, exist_ok=True)
    try:
        manifest = request_json(f"{clean_base}/manifest.json", timeout=8, attempts=1)
        ok, _ = validate_manifest(manifest)
        if not ok:
            LOGGER.info("Remote manifest.json did not pass validation; skipping fallback seed")
            return 0
    except Exception as exc:
        LOGGER.info("No previous deployed manifest found at %s (%s)", clean_base, type(exc).__name__)
        return 0

    saved = 0
    for section in SECTION_NAMES:
        info = (manifest.get("sections") or {}).get(section)
        if not isinstance(info, dict) or info.get("status") != "valid":
            continue
        filename = info.get("file") or f"{section}.json"
        if "/" in filename or "\\" in filename or not filename.endswith(".json"):
            continue
        try:
            envelope = request_json(f"{clean_base}/{filename}", timeout=8, attempts=1)
            ok, _ = validate_section_envelope(section, envelope)
            if ok:
                (out / f"{section}.json").write_text(
                    json.dumps(envelope, ensure_ascii=False), encoding="utf-8"
                )
                saved += 1
        except Exception as exc:
            LOGGER.info("Could not fetch previous %s (%s)", filename, type(exc).__name__)
    LOGGER.info("Seeded %s previous valid sections from %s", saved, clean_base)
    return saved


def main():
    parser = argparse.ArgumentParser(description="Fetch previous valid website JSON snapshots for fallback")
    parser.add_argument("--base-url", required=True, help="Base URL of published data directory (e.g. https://user.github.io/repo/data)")
    parser.add_argument("--output-dir", required=True, help="Local directory to store downloaded valid section JSONs")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    fetch_previous_snapshots(args.base_url, args.output_dir)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
