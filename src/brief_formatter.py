"""Compact 6-7 card Persian Telegram Morning Brief formatter with inline dashboard buttons."""
from src import config, writer
from src.news import safe_url


def build_dashboard_keyboard(website_url=None):
    """Build inline keyboard buttons for the 4 dashboard rooms without printing raw URLs in text."""
    base = safe_url(website_url if website_url is not None else config.WEBSITE_URL)
    if not base:
        return None
    base = base.rstrip("/")
    return {
        "inline_keyboard": [
            [
                {"text": "📰 داشبورد صبحگاهی", "url": f"{base}/#brief"},
                {"text": "💻 میز کد و شغل", "url": f"{base}/#dev"},
            ],
            [
                {"text": "🎬 رسانه و یوتیوب", "url": f"{base}/#media"},
                {"text": "📡 کانال‌های تلگرام", "url": f"{base}/#feeds"},
            ],
        ]
    }


def _card(text, image_url="", reply_markup=None):
    item = {"text": text.strip(), "image_url": safe_url(image_url) if image_url else ""}
    if reply_markup is not None:
        item["reply_markup"] = reply_markup
    return item


def build_compact_messages(raw_snapshot):
    """Turn a collected raw snapshot into a clean, scannable 6-7 card Telegram digest."""
    sections = raw_snapshot.get("sections") or {}
    stamp = raw_snapshot.get("local_stamp") or ""
    tz = raw_snapshot.get("timezone") or config.TIMEZONE
    messages = []

    # Card 1: Morning Pulse (Calendar + Weather)
    cal = sections.get("calendar")
    weather_data = sections.get("weather")
    pulse_lines = [f"☀️ **بریفینگ صبحگاهی**", f"{stamp} ({tz})"]
    if cal and cal.get("available"):
        status = "تعطیل رسمی" if cal.get("is_holiday") else "روز کاری"
        pulse_lines.append(f"\n📅 **{cal.get('date_jalali', '')}** · {status}")
        for ev in (cal.get("events") or [])[:2]:
            pulse_lines.append(f"▫️ {writer.plain_field(ev, 140)}")
    if weather_data and weather_data.get("current"):
        cur = weather_data["current"]
        city = writer.plain_field(weather_data.get("city") or config.CITY_NAME, 60)
        pulse_lines.append(
            f"\n🌤 **هوای {city}**: {writer.plain_field(cur.get('description', ''), 80)} · "
            f"{cur.get('temp', 0):g}°C · رطوبت {cur.get('humidity', 0)}٪"
        )
        slots = weather_data.get("forecast") or []
        if slots:
            preview = " | ".join(
                f"{s.get('local_time', '').split('، ')[-1]} ({s.get('temp', 0):g}°)"
                for s in slots[:3]
                if isinstance(s, dict)
            )
            if preview:
                pulse_lines.append(f"⏱ ۱۲ ساعت آینده: {preview}")
    if len(pulse_lines) > 2:
        messages.append(_card("\n".join(pulse_lines)))

    # Card 2: Compact News Headlines (Iran + World)
    raw_news = sections.get("news") or {}
    if raw_news:
        news_lines = [f"📰 **گزیدهٔ اخبار ایران و جهان**"]
        count = 0
        for category, items in raw_news.items():
            if not items:
                continue
            news_lines.append(f"\n**{writer.plain_field(category, 60)}**")
            for item in items[:2]:
                title = writer.plain_field(item.get("title", ""), 140)
                src_name = writer.plain_field(item.get("source", ""), 40)
                link = safe_url(item.get("link", ""))
                if not title or not link:
                    continue
                news_lines.append(f"▫️ {title} ({src_name})\n{link}")
                count += 1
                if count >= 6:
                    break
            if count >= 6:
                break
        if count:
            messages.append(_card("\n".join(news_lines)))

    # Card 3: Dev Desk (GitHub + HF + HN) & Matched Jobs
    dev = sections.get("dev_desk") or {}
    hn = sections.get("hacker_news") or []
    jobs_data = sections.get("jobs") or {}
    dev_lines = []
    repos = (dev.get("github_repos") or [])[:2]
    if repos:
        dev_lines.append("🚀 **ریپوهای داغ گیت‌هاب**")
        for r in repos:
            lang = f" · {r['language']}" if r.get("language") else ""
            dev_lines.append(f"▫️ **{r['full_name']}** (⭐ {r.get('stars', 0)}{lang})\n{r['url']}")
    papers = (dev.get("hf_papers") or [])[:2]
    if papers:
        dev_lines.append("\n🧠 **مقالات روز Hugging Face**")
        for p in papers:
            dev_lines.append(f"▫️ {writer.plain_field(p.get('title', ''), 120)} (▲ {p.get('upvotes', 0)})\n{p['url']}")
    if hn:
        dev_lines.append("\n🔶 **Hacker News**")
        for h in hn[:2]:
            dev_lines.append(f"▫️ {writer.plain_field(h.get('title', ''), 120)}\n{safe_url(h.get('link', ''))}")
    matched_jobs = (jobs_data.get("jobs") or [])[:3]
    if matched_jobs:
        dev_lines.append("\n💼 **فرصت‌های شغلی هم‌خوان با رزومهٔ شما**")
        for j in matched_jobs:
            loc = f" · {j['location']}" if j.get("location") else ""
            dev_lines.append(
                f"▫️ **{writer.plain_field(j['title'], 100)}** ({j.get('match_score', 0)}٪ تطابق{loc})\n{j['url']}"
            )
    if dev_lines:
        messages.append(_card("💻 **میز توسعه‌دهنده و کاریابی**\n\n" + "\n".join(dev_lines)))

    # Card 4: YouTube New Uploads (with top video thumbnail)
    yt = sections.get("youtube") or {}
    yt_items = yt.get("items") or []
    fresh_yt = [v for v in yt_items if v.get("is_new_today")] or yt_items[:3]
    if fresh_yt:
        yt_lines = [f"📺 **ویدیوهای تازهٔ یوتیوب** ({len(fresh_yt)} ویدیو)"]
        for v in fresh_yt[:4]:
            desc = writer.plain_field(v.get("description", ""), 110)
            desc_line = f"\n   {desc}" if desc else ""
            yt_lines.append(
                f"▫️ **{writer.plain_field(v['title'], 110)}** — `{v.get('channel_handle') or v.get('channel_name')}`"
                f"{desc_line}\n{v['url']}"
            )
        top_thumb = fresh_yt[0].get("thumbnail_url") or ""
        messages.append(_card("\n".join(yt_lines), image_url=top_thumb))

    # Card 5: Learning & Daily Vocabulary
    insights = sections.get("insights") or []
    vocab = sections.get("vocabulary") or []
    study_lines = []
    if insights:
        ins = insights[0]
        study_lines.append(f"💡 **نکتهٔ یادگیری**: {writer.plain_field(ins.get('title', ''), 120)}")
        summary = writer.plain_field(ins.get("summary", ""), 260)
        if summary:
            study_lines.append(summary)
        action = writer.plain_field(ins.get("action", ""), 180)
        if action:
            study_lines.append(f"🎯 تمرین امروز: {action}")
    if vocab:
        study_lines.append("\n📚 **واژگان امروز**")
        for w in vocab[:4]:
            word = writer.plain_field(w.get("word", ""), 40)
            fa = writer.plain_field(w.get("translation", ""), 80)
            study_lines.append(f"▫️ `{word}` — {fa}")
    if study_lines:
        messages.append(_card("\n".join(study_lines)))

    # Card 6: Culture, Media, Free Games & Poetry
    poetry = sections.get("poetry")
    media = sections.get("media_hub") or {}
    games_data = sections.get("games") or {}
    spotify = sections.get("spotify_track")
    culture_lines = []
    if poetry and poetry.get("couplets"):
        first_pair = poetry["couplets"][0]
        culture_lines.append(f"📜 **فال حافظ** ({poetry.get('title', '')})")
        culture_lines.append(f"❝ {first_pair[0]} / {first_pair[1]} ❞")
    if spotify and safe_url(spotify.get("link", "")):
        culture_lines.append(f"\n🎵 **آهنگ روز**: {spotify['title']} — {spotify['artist']}\n{spotify['link']}")
    epic = (games_data.get("epic_free") or [])[:1]
    if epic:
        culture_lines.append(f"\n🎮 **بازی رایگان**: {epic[0]['title']} ({epic[0]['platform']})\n{epic[0]['url']}")
    books = (media.get("books") or [])[:1]
    if books:
        culture_lines.append(f"\n📖 **کتاب روز**: {books[0]['title']} — {books[0]['author']}\n{books[0]['url']}")
    movies = (media.get("movies") or [])[:1]
    if movies:
        culture_lines.append(f"\n🎬 **فیلم ترند**: {movies[0]['title']}\n{movies[0]['url']}")
    if culture_lines:
        messages.append(_card("🎭 **رسانه، فرهنگ و بازی**\n\n" + "\n".join(culture_lines)))

    # Card 7 (optional visual finale): NASA APOD
    nasa_data = sections.get("nasa")
    if nasa_data and nasa_data.get("title"):
        nasa_text = (
            f"🌌 **تصویر نجومی ناسا**\n**{writer.plain_field(nasa_data['title'], 140)}**\n\n"
            f"{writer.plain_field(nasa_data.get('explanation', ''), 320)}\n"
            f"منبع: {safe_url(nasa_data.get('source_url', ''))}"
        )
        messages.append(_card(nasa_text, image_url=nasa_data.get("image_url", "")))

    # Attach inline dashboard buttons to the final card (never printing raw URL in text)
    keyboard = build_dashboard_keyboard()
    if keyboard and messages:
        messages[-1]["reply_markup"] = keyboard

    return messages
