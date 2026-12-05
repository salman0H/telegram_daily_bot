"""Offline-first personal knowledge bank parsed from the user's shared Google Docs."""
import argparse
from datetime import datetime
import json
import logging
from pathlib import Path
import re
from src import config
from src.http_client import request_bytes

LOGGER = logging.getLogger(__name__)
KNOWLEDGE_BANK_PATH = Path(__file__).resolve().parents[1] / "data" / "knowledge_bank.json"

DEFAULT_SOURCES = [
    {
        "id": "world_history",
        "domain": "تاریخ جهان",
        "source": "اطلس تاریخ جهان (Google Docs)",
        "doc_id": "1Rj2xyisDlu3VLPQcfn1okVOH9XDjlI9PQmiQeISqVMQ",
        "pattern": r"^(بخش\s*[۰-۹0-9]+\s*[:：]\s*.+)$",
        "default_action": "یک نکتهٔ کلیدی از این دورهٔ تاریخی را در دو جمله به زبان خودت خلاصه کن.",
    },
    {
        "id": "critical_thinking",
        "domain": "فلسفه و تفکر انتقادی",
        "source": "یادداشت‌های تحلیلی و فلسفی (Google Docs)",
        "doc_id": "1SbKswQ9j_84mEE7IEZQvIXFOqNMQzUsn7J2iL-X82Qc",
        "pattern": r"^(فصل\s*[۰-۹0-9]+\s*[:：]\s*.+)$",
        "default_action": "امروز یک نمونهٔ واقعی مرتبط با این بحث در خبرها یا گفت‌وگوهای روزمره پیدا کن.",
    },
    {
        "id": "frontend_engineering",
        "domain": "مهندسی فرانت‌اند",
        "source": "یادداشت‌های مصاحبه Senior Frontend (Google Docs)",
        "doc_id": "1JdBRHxOl5sEfpVkaIRyMRWVqlW1eTp93FwUb0hhcymg",
        "pattern": r"^(سوال\s*[۰-۹0-9]+\s*[:：]\s*.+)$",
        "default_action": "این سناریو را در ۳ دقیقه با صدای بلند طوری توضیح بده که انگار در مصاحبهٔ فنی هستی.",
    },
    {
        "id": "english_grammar",
        "domain": "گرامر انگلیسی",
        "source": "جزوهٔ گرامر انگلیسی (Google Docs)",
        "doc_id": "1cW596y0SlCDvRUYDeP3RczW3SompEbOW-13tbghtegE",
        "pattern": r"^(بخش\s+[^:：\n]{1,35}\s*[:：]\s*.+)$",
        "default_action": "دو جملهٔ واقعی انگلیسی با این ساختار گرامری دربارهٔ کار امروزت بنویس.",
    },
]


def _clean_text(value):
    text = re.sub(r"\r\n?", "\n", value or "")
    text = text.replace("\ufeff", "").replace("\u200b", "")
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.splitlines()]
    return "\n".join(line for line in lines if line)


def _truncate_markdown(text, limit=1400):
    """Preserve Markdown line structure (bullets, headings, paragraphs) while bounding length."""
    raw_lines = [line.strip() for line in (text or "").splitlines()]
    formatted = []
    for line in raw_lines:
        if not line:
            if formatted and formatted[-1] != "":
                formatted.append("")
            continue
        # Convert Google Docs bullet markers (* item) into clean Markdown list items (- item)
        if re.match(r"^\*\s+", line):
            line = "- " + line[2:].strip()
        elif re.match(r"^[•▪▫]\s+", line):
            line = "- " + line[2:].strip()
        # Promote numbered sub-headings like "24.1. ..." into bold lines for clear hierarchy
        elif re.match(r"^\d+\.\d+\.?\s+", line) and len(line) <= 120:
            line = f"**{line}**"
        formatted.append(line)

    out, total = [], 0
    for line in formatted:
        next_len = total + len(line) + (1 if out else 0)
        if next_len > limit:
            if not out:
                out.append(line[:limit].rstrip() + "…")
            else:
                out.append("…")
            break
        out.append(line)
        total = next_len
    return "\n".join(out).strip()


def parse_document_sections(raw_text, source_meta):
    """Split a Google Doc plain-text export into structured knowledge cards."""
    text = _clean_text(raw_text)
    pattern = re.compile(source_meta["pattern"], re.MULTILINE)
    matches = list(pattern.finditer(text))
    if not matches:
        return []

    doc_url = f"https://docs.google.com/document/d/{source_meta['doc_id']}/edit"
    cards, seen_titles = [], set()
    for idx, match in enumerate(matches):
        title = re.sub(r"\s+", " ", match.group(1)).strip()[:180]
        start = match.end()
        end = matches[idx + 1].start() if idx + 1 < len(matches) else len(text)
        body = text[start:end].strip()
        # Skip table-of-contents lines that have no real section body.
        if len(body) < 100:
            continue
        title_key = title.casefold()
        if title_key in seen_titles:
            continue
        seen_titles.add(title_key)
        cards.append({
            "id": f"{source_meta['id']}-{len(cards) + 1}",
            "domain": source_meta["domain"],
            "title": title,
            "summary": _truncate_markdown(body, 1400),
            "action": source_meta["default_action"],
            "source": source_meta["source"],
            "link": doc_url,
        })
    return cards


def load_knowledge_bank(path=KNOWLEDGE_BANK_PATH):
    """Load validated offline knowledge cards from data/knowledge_bank.json."""
    bank_path = Path(path)
    if not bank_path.is_file():
        return []
    try:
        data = json.loads(bank_path.read_text(encoding="utf-8"))
        if not isinstance(data, dict) or data.get("version") != 1 or not isinstance(data.get("entries"), list):
            return []
        valid = []
        for entry in data["entries"]:
            if (isinstance(entry, dict)
                    and isinstance(entry.get("title"), str) and entry["title"].strip()
                    and isinstance(entry.get("summary"), str) and entry["summary"].strip()
                    and isinstance(entry.get("action"), str) and entry["action"].strip()):
                valid.append(entry)
        return valid
    except Exception as exc:
        LOGGER.warning("Knowledge bank unavailable (%s)", type(exc).__name__)
        return []


def select_daily_knowledge(now=None, count=2, path=KNOWLEDGE_BANK_PATH):
    """Deterministically select `count` cards from distinct domains for the given local day."""
    entries = load_knowledge_bank(path)
    if not entries:
        return []
    day = (now or datetime.now(config.LOCAL_TZ)).astimezone(config.LOCAL_TZ).date().toordinal()
    by_domain = {}
    for entry in entries:
        by_domain.setdefault(entry.get("domain") or "عمومی", []).append(entry)
    domains = list(by_domain.keys())
    selected = []
    for offset in range(count):
        domain = domains[(day + offset) % len(domains)]
        pool = by_domain[domain]
        # Advance through each domain's pool as days cycle through domains.
        cycle_index = (day // max(1, len(domains)) + offset) % len(pool)
        item = pool[cycle_index]
        selected.append({
            "id": f"k{offset + 1}",
            "domain": domain,
            "title": item["title"],
            "summary": item["summary"],
            "action": item["action"],
            "source": item.get("source", ""),
            "link": item.get("link", ""),
        })
    return selected


def sync_from_google_docs(output_path=KNOWLEDGE_BANK_PATH, local_dir=None):
    """Fetch (or read locally cached) Google Docs exports configured in data/sources.json."""
    from src import sources
    doc_sources = sources.load_knowledge_docs(fallback=DEFAULT_SOURCES)
    all_entries = []
    for index, meta in enumerate(doc_sources, 1):
        raw = ""
        if local_dir:
            candidate = Path(local_dir) / f"doc_{index}_{meta['doc_id']}.txt"
            if candidate.is_file():
                raw = candidate.read_text(encoding="utf-8")
        if not raw:
            url = f"https://docs.google.com/document/d/{meta['doc_id']}/export?format=txt"
            raw = request_bytes(url, timeout=20, attempts=2).decode("utf-8", errors="replace")
        cards = parse_document_sections(raw, meta)
        LOGGER.info("Parsed %s cards from %s", len(cards), meta["domain"])
        all_entries.extend(cards)

    payload = {
        "version": 1,
        "updated_at": datetime.now(config.LOCAL_TZ).isoformat(),
        "total": len(all_entries),
        "entries": all_entries,
    }
    out = Path(output_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    return all_entries


def main():
    parser = argparse.ArgumentParser(description="Sync personal Google Docs into data/knowledge_bank.json")
    parser.add_argument("--sync", action="store_true", help="Fetch latest text exports from Google Docs")
    parser.add_argument("--local-dir", help="Optional directory containing pre-downloaded doc_*.txt exports")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    if args.sync or args.local_dir:
        entries = sync_from_google_docs(local_dir=args.local_dir)
        print(f"Synced {len(entries)} knowledge cards into {KNOWLEDGE_BANK_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
