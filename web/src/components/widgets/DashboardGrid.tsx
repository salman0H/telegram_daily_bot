import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Briefcase,
  Calendar,
  ChevronLeft,
  ChevronRight,
  CloudSun,
  Droplets,
  ExternalLink,
  Music,
  PlayCircle,
  Send,
  SlidersHorizontal,
  Telescope,
  Wind,
} from 'lucide-react';
import { RoomId, SiteDataBundle } from '../../services/dataService';
import { fetchLiveWeather, LiveWeatherData, PRESET_CITIES } from '../../services/liveWeatherService';
import { UserProfile } from '../../services/profileService';
import { PaletteId } from '../../styles/themes';
import { BrandLogo } from '../BrandLogo';
import { SafeImage } from '../SafeImage';
import { ThemePicker } from '../ThemePicker';

interface SpotlightSlide {
  id: string;
  tag: string;
  source: string;
  title: string;
  summary: string;
  imageUrl?: string;
  fallbackUrl?: string;
  url: string;
  room: RoomId;
  roomLabel: string;
}

interface Props {
  data: SiteDataBundle;
  profile: UserProfile;
  liveClock: { weekday: string; jalaliDate: string; clock: string; gregorianDate: string };
  updateRelative: string;
  isStale: boolean;
  palette: PaletteId;
  theme: 'light' | 'dark';
  bookmarksCount: number;
  channelUrl: string;
  onPaletteChange: (next: PaletteId) => void;
  onThemeToggle: () => void;
  onOpenBookmarks: () => void;
  onOpenSettings: () => void;
  onSwitchRoom: (room: RoomId) => void;
}

export function DashboardGrid({
  data,
  liveClock,
  updateRelative,
  isStale,
  palette,
  theme,
  bookmarksCount,
  channelUrl,
  onPaletteChange,
  onThemeToggle,
  onOpenBookmarks,
  onOpenSettings,
  onSwitchRoom,
}: Props) {
  const [liveWeather, setLiveWeather] = useState<LiveWeatherData | null>(null);
  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    let active = true;
    const city = PRESET_CITIES[0];
    fetchLiveWeather(city.lat, city.lon, city.label)
      .then((w) => {
        if (active && w) setLiveWeather(w);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Build mixed curated spotlight slides (Iranian photo news + Free Game + YouTube + Movie)
  const slides = useMemo<SpotlightSlide[]>(() => {
    const out: SpotlightSlide[] = [];
    const newsItems = data.news?.data.items ?? [];
    const iranPhotoNews = newsItems.filter((n) => n.lang === 'fa' && n.image?.url);
    const anyPhotoNews = newsItems.filter((n) => n.image?.url);
    const topNews = [...iranPhotoNews, ...anyPhotoNews.filter((n) => !iranPhotoNews.includes(n))].slice(0, 2);

    for (const n of topNews) {
      out.push({
        id: `slide-news-${n.id}`,
        tag: n.category,
        source: n.source,
        title: n.title,
        summary: n.summary,
        imageUrl: n.image?.url,
        fallbackUrl: n.image?.fallback_url,
        url: n.url,
        room: 'news',
        roomLabel: 'همه اخبار',
      });
    }

    const yt = data.youtube?.data.items?.[0];
    if (yt) {
      out.push({
        id: `slide-yt-${yt.id}`,
        tag: 'ویدیوی تازهٔ یوتیوب',
        source: yt.channel_handle || yt.channel_name,
        title: yt.title,
        summary: yt.description,
        imageUrl: yt.thumbnail_url,
        url: yt.url,
        room: 'media',
        roomLabel: 'بخش رسانه و یوتیوب',
      });
    }

    const game = data.games?.data.epic_free?.[0] || data.games?.data.giveaways?.[0];
    if (game) {
      out.push({
        id: `slide-game-${game.url}`,
        tag: 'بازی رایگان امروز',
        source: game.platform,
        title: game.title,
        summary: game.description,
        imageUrl: game.image_url,
        url: game.url,
        room: 'media',
        roomLabel: 'همه بازی‌های رایگان',
      });
    }

    const movie = data.media_hub?.data.movies?.[0];
    if (movie) {
      out.push({
        id: `slide-movie-${movie.url}`,
        tag: 'فیلم ترند هفته',
        source: movie.source || 'Cinema',
        title: movie.title,
        summary: movie.overview,
        imageUrl: movie.poster_url,
        url: movie.url,
        room: 'media',
        roomLabel: 'سینما و کتاب',
      });
    }

    return out;
  }, [data.news, data.youtube, data.games, data.media_hub]);

  // Auto-advance spotlight slider every 9 seconds
  useEffect(() => {
    if (slides.length <= 1) return;
    const id = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slides.length);
    }, 9000);
    return () => window.clearInterval(id);
  }, [slides.length]);

  const activeSlide = slides[slideIdx % Math.max(slides.length, 1)] || null;
  const featuredTrack =
    data.music?.data.featured || data.music?.data.chart?.[0] || data.music?.data.new_releases?.[0] || null;
  const cal = data.calendar?.data || null;
  const nasa = data.nasa?.data || null;

  const temp = liveWeather ? Math.round(liveWeather.current.temp) : data.weather?.data.current.temp;
  const weatherDesc = liveWeather?.current.description || data.weather?.data.current.description || 'در حال دریافت...';
  const humidity = liveWeather?.current.humidity ?? data.weather?.data.current.humidity;
  const wind = liveWeather?.current.wind_speed ?? data.weather?.data.current.wind_speed;
  const forecastSlots = (liveWeather?.forecast || data.weather?.data.forecast || []).slice(0, 3);

  return (
    <section className="bento-dashboard" aria-label="داشبورد صبحگاهی">
      {/* Row 1: 4 Symmetric Bento Cards (4-col desktop, 2x2 tablet, 1x4 mobile -> ZERO empty holes!) */}
      <div className="bento-row-quad">
        {/* Card 1: Personal Command Hub (Merged Header Info + Controls) */}
        <article className="bento-card bento-card-command">
          <div className="command-brand-row">
            <BrandLogo size={42} />
            <div className="brand-title-wrap">
              <span className="brand-title" style={{ fontSize: '1.05rem' }}>
                بریف صبحگاهی
              </span>
              <span className="brand-sub ltr">Salman · Morning Intelligence</span>
            </div>
          </div>

          <div className="command-clock-row">
            <span className="command-clock clock-clean">{liveClock.clock}</span>
            <span className="command-freshness">
              <span className={`status-dot ${isStale ? 'stale' : 'fresh'}`} />
              <span>به‌روزرسانی: {updateRelative}</span>
            </span>
          </div>

          <div className="command-actions">
            <ThemePicker
              palette={palette}
              mode={theme}
              onPaletteChange={onPaletteChange}
              onModeToggle={onThemeToggle}
            />
            <button type="button" className="btn-ghost" onClick={onOpenBookmarks}>
              <Bookmark size={14} /> {bookmarksCount}
            </button>
            <button type="button" className="btn-ghost" onClick={onOpenSettings} aria-label="شخصی‌سازی">
              <SlidersHorizontal size={14} />
            </button>
            <a href={channelUrl} target="_blank" rel="noreferrer" className="btn-ghost" aria-label="کانال تلگرام">
              <Send size={13} />
            </a>
          </div>
        </article>

        {/* Card 2: Calendar & Quick Room Shortcuts */}
        <article className="bento-card bento-card-calendar">
          <div className="bento-card-head">
            <span className="bento-label">
              <Calendar size={15} /> تقویم امروز
            </span>
            {cal && (
              <span className={`bento-status-pill ${cal.is_holiday ? 'holiday' : ''}`}>
                {cal.is_holiday ? 'تعطیل رسمی' : 'روز کاری'}
              </span>
            )}
          </div>
          <div className="bento-date-hero">
            {liveClock.weekday}، {liveClock.jalaliDate}
          </div>
          <p className="bento-muted-line">
            {cal?.events && cal.events.length > 0 ? cal.events[0] : liveClock.gregorianDate}
          </p>
          <div className="bento-kpi-strip">
            <button type="button" className="bento-kpi" onClick={() => onSwitchRoom('dev')}>
              <Briefcase size={13} /> رادار شغلی
            </button>
            <button type="button" className="bento-kpi" onClick={() => onSwitchRoom('media')}>
              <PlayCircle size={13} /> یوتیوب
            </button>
          </div>
        </article>

        {/* Card 3: Live Weather */}
        <article className="bento-card bento-card-weather">
          <div className="bento-card-head">
            <span className="bento-label">
              <CloudSun size={15} /> آب‌وهوای {data.weather?.data.city || 'مشهد'}
            </span>
            {liveWeather && <span className="bento-live-pill">زنده</span>}
          </div>
          <div className="bento-weather-main">
            <span className="bento-temp">{temp !== undefined ? `${Math.round(temp)}°` : '—'}</span>
            <div className="bento-weather-meta">
              <span className="bento-weather-desc">{weatherDesc}</span>
              <div className="bento-weather-stats">
                {humidity !== undefined && (
                  <span>
                    <Droplets size={12} /> {humidity}٪
                  </span>
                )}
                {wind !== undefined && (
                  <span>
                    <Wind size={12} /> {wind} m/s
                  </span>
                )}
              </div>
            </div>
          </div>
          {forecastSlots.length > 0 && (
            <div className="bento-forecast-row">
              {forecastSlots.map((slot, idx) => (
                <div key={idx} className="bento-forecast-chip">
                  <span>{slot.local_time.split('، ').pop()}</span>
                  <strong>{Math.round(slot.temp)}°</strong>
                </div>
              ))}
            </div>
          )}
        </article>

        {/* Card 4: Music of the Day */}
        <article className="bento-card bento-card-music">
          <div className="bento-card-head">
            <span className="bento-label">
              <Music size={15} /> موسیقی روز
            </span>
            <button type="button" className="source-pill" onClick={() => onSwitchRoom('media')}>
              آلبوم‌ها
            </button>
          </div>
          {featuredTrack ? (
            <div className="bento-music-body">
              <a href={featuredTrack.url} target="_blank" rel="noreferrer" className="bento-music-art">
                <SafeImage
                  url={featuredTrack.image?.url}
                  fallbackUrl={featuredTrack.image?.fallback_url}
                  alt={featuredTrack.title}
                  source={featuredTrack.source}
                />
              </a>
              <div className="bento-music-info">
                <a href={featuredTrack.url} target="_blank" rel="noreferrer" className="bento-music-title" dir="auto">
                  {featuredTrack.title}
                </a>
                <span className="bento-music-artist" dir="auto">
                  {featuredTrack.artist}
                </span>
                <a href={featuredTrack.url} target="_blank" rel="noreferrer" className="bento-action-link">
                  پخش <ExternalLink size={12} />
                </a>
              </div>
            </div>
          ) : (
            <p className="bento-muted-line">موسیقی امروز در دسترس نیست.</p>
          )}
        </article>
      </div>

      {/* Row 2: Interactive Multi-Source Spotlight Slider + Visible NASA APOD */}
      <div className="bento-row-bottom">
        {activeSlide && (
          <article className="bento-card bento-hero-story">
            {activeSlide.imageUrl && (
              <a href={activeSlide.url} target="_blank" rel="noreferrer" className="bento-hero-media">
                <SafeImage
                  url={activeSlide.imageUrl}
                  fallbackUrl={activeSlide.fallbackUrl}
                  alt={activeSlide.title}
                  source={activeSlide.source}
                />
              </a>
            )}
            <div className="bento-hero-content">
              <div className="intel-card-top">
                <div className="bento-hero-tags">
                  <span className="match-badge">{activeSlide.tag}</span>
                  <span className="source-pill">{activeSlide.source}</span>
                </div>
                {slides.length > 1 && (
                  <div className="slider-controls">
                    <button
                      type="button"
                      className="bookmark-btn"
                      aria-label="اسلاید قبلی"
                      onClick={() => setSlideIdx((prev) => (prev - 1 + slides.length) % slides.length)}
                    >
                      <ChevronRight size={14} />
                    </button>
                    <button
                      type="button"
                      className="bookmark-btn"
                      aria-label="اسلاید بعدی"
                      onClick={() => setSlideIdx((prev) => (prev + 1) % slides.length)}
                    >
                      <ChevronLeft size={14} />
                    </button>
                  </div>
                )}
              </div>

              <h2 className="bento-hero-title" dir="auto">
                <a href={activeSlide.url} target="_blank" rel="noreferrer">
                  {activeSlide.title}
                </a>
              </h2>
              {activeSlide.summary && (
                <p className="bento-hero-summary" dir="auto">
                  {activeSlide.summary}
                </p>
              )}

              <div className="bento-hero-footer">
                <a href={activeSlide.url} target="_blank" rel="noreferrer" className="btn-solid">
                  مشاهدهٔ کامل <ExternalLink size={13} />
                </a>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => onSwitchRoom(activeSlide.room)}
                >
                  {activeSlide.roomLabel}
                </button>
              </div>

              {slides.length > 1 && (
                <div className="slider-dots">
                  {slides.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      aria-label={`اسلاید ${idx + 1}`}
                      className={`slider-dot ${idx === slideIdx ? 'active' : ''}`}
                      onClick={() => setSlideIdx(idx)}
                    />
                  ))}
                </div>
              )}
            </div>
          </article>
        )}

        {nasa && (
          <article className="bento-card bento-nasa-spotlight">
            <a href={nasa.hd_url || nasa.source_url} target="_blank" rel="noreferrer" className="bento-nasa-media">
              <SafeImage
                url={nasa.image?.url}
                fallbackUrl={nasa.image?.fallback_url}
                alt={nasa.title}
                source="NASA APOD"
              />
              <div className="bento-nasa-overlay">
                <span className="bento-nasa-kicker">
                  <Telescope size={12} /> تصویر نجومی ناسا · {nasa.date}
                </span>
                <h3 className="bento-nasa-title" dir="auto">
                  {nasa.title}
                </h3>
              </div>
            </a>
          </article>
        )}
      </div>
    </section>
  );
}
