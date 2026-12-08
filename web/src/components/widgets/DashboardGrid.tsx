import { useCallback, useEffect, useMemo, useRef, useState, type TouchEvent } from 'react';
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
import { FallbackKind, SafeImage } from '../SafeImage';
import { ThemePicker } from '../ThemePicker';

const SLIDE_DURATION_MS = 8000;
const PROGRESS_TICK_MS = 50;

interface SpotlightSlide {
  id: string;
  tag: string;
  shortLabel: string;
  source: string;
  title: string;
  summary: string;
  imageUrl?: string;
  fallbackUrl?: string;
  url: string;
  room: RoomId;
  roomLabel: string;
  kind: FallbackKind;
  isPortrait?: boolean;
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
  const [mountedSlides, setMountedSlides] = useState<number[]>([0]);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 720px)').matches : false,
  );

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const touchDeltaXRef = useRef(0);

  useEffect(() => {
    const mql = window.matchMedia('(max-width: 720px)');
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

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

  // Build mixed curated spotlight slides (Iranian photo news + YouTube + Free Game + Movie)
  const slides = useMemo<SpotlightSlide[]>(() => {
    const out: SpotlightSlide[] = [];
    const newsItems = data.news?.data.items ?? [];
    const iranPhotoNews = newsItems.filter((n) => n.lang === 'fa' && n.image?.url);
    const anyPhotoNews = newsItems.filter((n) => n.image?.url);
    const topNews = [...iranPhotoNews, ...anyPhotoNews.filter((n) => !iranPhotoNews.includes(n))].slice(0, 2);

    for (const [idx, n] of topNews.entries()) {
      out.push({
        id: `slide-news-${n.id}`,
        tag: n.category,
        shortLabel: idx === 0 ? 'خبر اول' : 'خبر',
        source: n.source,
        title: n.title,
        summary: n.summary,
        imageUrl: n.image?.url,
        fallbackUrl: n.image?.fallback_url,
        url: n.url,
        room: 'news',
        roomLabel: 'همه اخبار',
        kind: 'news',
      });
    }

    const yt = data.youtube?.data.items?.[0];
    if (yt) {
      out.push({
        id: `slide-yt-${yt.id}`,
        tag: 'ویدیوی تازهٔ یوتیوب',
        shortLabel: 'یوتیوب',
        source: yt.channel_handle || yt.channel_name,
        title: yt.title,
        summary: yt.description,
        imageUrl: yt.thumbnail_url,
        url: yt.url,
        room: 'media',
        roomLabel: 'رسانه و یوتیوب',
        kind: 'youtube',
      });
    }

    const game = data.games?.data.epic_free?.[0] || data.games?.data.giveaways?.[0];
    if (game) {
      out.push({
        id: `slide-game-${game.url}`,
        tag: 'بازی رایگان امروز',
        shortLabel: 'بازی رایگان',
        source: game.platform,
        title: game.title,
        summary: game.description,
        imageUrl: game.image_url,
        url: game.url,
        room: 'media',
        roomLabel: 'بازی‌های رایگان',
        kind: 'games',
      });
    }

    const movie = data.media_hub?.data.movies?.[0];
    if (movie) {
      out.push({
        id: `slide-movie-${movie.url}`,
        tag: 'فیلم ترند هفته',
        shortLabel: 'فیلم',
        source: movie.source || 'Cinema',
        title: movie.title,
        summary: movie.overview,
        imageUrl: movie.poster_url,
        url: movie.url,
        room: 'media',
        roomLabel: 'سینما و کتاب',
        kind: 'movies',
        isPortrait: true,
      });
    }

    return out;
  }, [data.news, data.youtube, data.games, data.media_hub]);

  const safeSlideIdx = slides.length > 0 ? slideIdx % slides.length : 0;

  useEffect(() => {
    setMountedSlides((prev) => (prev.includes(safeSlideIdx) ? prev : [...prev, safeSlideIdx]));
  }, [safeSlideIdx]);

  const goToSlide = useCallback(
    (nextIndex: number) => {
      if (slides.length === 0) return;
      const normalized = ((nextIndex % slides.length) + slides.length) % slides.length;
      setSlideIdx(normalized);
      setProgress(0);
    },
    [slides.length],
  );

  const goNext = useCallback(() => {
    goToSlide(safeSlideIdx + 1);
  }, [goToSlide, safeSlideIdx]);

  const goPrev = useCallback(() => {
    goToSlide(safeSlideIdx - 1);
  }, [goToSlide, safeSlideIdx]);

  // Auto-advance spotlight slider with smooth progress bar & pause-on-hover/touch
  useEffect(() => {
    if (slides.length <= 1 || isPaused) return;
    const step = (PROGRESS_TICK_MS / SLIDE_DURATION_MS) * 100;
    const id = window.setInterval(() => {
      setProgress((prev) => {
        if (prev + step >= 100) {
          setSlideIdx((curr) => (curr + 1) % slides.length);
          return 0;
        }
        return prev + step;
      });
    }, PROGRESS_TICK_MS);
    return () => window.clearInterval(id);
  }, [slides.length, isPaused]);

  const handleTouchStart = (e: TouchEvent<HTMLElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    touchDeltaXRef.current = 0;
    setIsPaused(true);
  };

  const handleTouchMove = (e: TouchEvent<HTMLElement>) => {
    if (!touchStartRef.current || !e.touches[0]) return;
    const dx = e.touches[0].clientX - touchStartRef.current.x;
    const dy = e.touches[0].clientY - touchStartRef.current.y;
    if (Math.abs(dx) > Math.abs(dy)) {
      touchDeltaXRef.current = dx;
    }
  };

  const handleTouchEnd = () => {
    const dx = touchDeltaXRef.current;
    if (Math.abs(dx) > 45 && slides.length > 1) {
      if (dx > 0) {
        goNext();
      } else {
        goPrev();
      }
    }
    touchStartRef.current = null;
    touchDeltaXRef.current = 0;
    setIsPaused(false);
  };

  const activeSlide = slides[safeSlideIdx] || null;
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
                  maxWidth={220}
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

      {/* Row 2: Cinematic Full-Bleed Spotlight Slider (Model 1) + Visible NASA APOD */}
      <div className="bento-row-bottom">
        {activeSlide && (
          <article
            className={`bento-card cinema-spotlight ${isPaused ? 'is-paused' : ''}`}
            aria-roledescription="carousel"
            aria-label="برگزیده‌های امروز"
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            onFocus={() => setIsPaused(true)}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setIsPaused(false);
              }
            }}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={handleTouchEnd}
          >
            {/* Full-bleed crossfade background layers (lazy-mounted per visited slide) */}
            <div className="cinema-spotlight-stage" aria-hidden="true">
              {slides.map((s, idx) => {
                const isActive = idx === safeSlideIdx;
                if (!isActive && !mountedSlides.includes(idx)) return null;
                return (
                  <div
                    key={s.id}
                    className={`cinema-spotlight-layer ${isActive ? 'is-active' : ''} ${
                      s.isPortrait ? 'is-portrait' : ''
                    }`}
                  >
                    <SafeImage
                      url={s.imageUrl}
                      fallbackUrl={s.fallbackUrl}
                      alt={s.title}
                      source={s.source}
                      kind={s.kind}
                      loading={isActive ? 'eager' : 'lazy'}
                      fetchPriority={isActive ? 'high' : 'low'}
                      maxWidth={s.isPortrait ? 320 : undefined}
                      className={s.isPortrait ? 'cinema-bg-blur' : 'cinema-bg-img'}
                    />
                    {s.isPortrait && s.imageUrl && (
                      <div className="cinema-portrait-frame">
                        <SafeImage
                          url={s.imageUrl}
                          fallbackUrl={s.fallbackUrl}
                          alt={s.title}
                          source={s.source}
                          kind={s.kind}
                          loading={isActive ? 'eager' : 'lazy'}
                          maxWidth={320}
                          className="safe-img"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
              <div className="cinema-spotlight-scrim" />
            </div>

            {/* Top bar: Category tags + Large Glass Controls */}
            <div className="cinema-spotlight-top">
              <div className="bento-hero-tags">
                <span className="match-badge">{activeSlide.tag}</span>
                <span className="cinema-source-pill">{activeSlide.source}</span>
              </div>
              {slides.length > 1 && (
                <div className="cinema-nav-cluster">
                  <span className="cinema-counter" aria-live="polite">
                    {safeSlideIdx + 1} / {slides.length}
                  </span>
                  <button
                    type="button"
                    className="cinema-arrow-btn"
                    aria-label="اسلاید قبلی"
                    onClick={goPrev}
                  >
                    <ChevronRight size={18} />
                  </button>
                  <button
                    type="button"
                    className="cinema-arrow-btn"
                    aria-label="اسلاید بعدی"
                    onClick={goNext}
                  >
                    <ChevronLeft size={18} />
                  </button>
                </div>
              )}
            </div>

            {/* Bottom overlay: Copy + CTAs + Clickable Thumbnail Strip */}
            <div className="cinema-spotlight-bottom">
              <div key={activeSlide.id} className="cinema-spotlight-copy">
                <h2 className="cinema-spotlight-title" dir="auto">
                  <a href={activeSlide.url} target="_blank" rel="noreferrer">
                    {activeSlide.title}
                  </a>
                </h2>
                {activeSlide.summary && (
                  <p className="cinema-spotlight-summary" dir="auto">
                    {activeSlide.summary}
                  </p>
                )}
                <div className="cinema-spotlight-actions">
                  <a href={activeSlide.url} target="_blank" rel="noreferrer" className="cinema-cta-primary">
                    مشاهدهٔ کامل <ExternalLink size={14} />
                  </a>
                  <button
                    type="button"
                    className="cinema-cta-glass"
                    onClick={() => onSwitchRoom(activeSlide.room)}
                  >
                    {activeSlide.roomLabel}
                  </button>
                </div>
              </div>

              {slides.length > 1 && (
                <div className="cinema-thumbs-rail" role="tablist" aria-label="انتخاب اسلاید برگزیده">
                  {slides.map((s, idx) => {
                    const isActive = idx === safeSlideIdx;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-label={`${s.shortLabel}: ${s.title}`}
                        title={`${s.tag} — ${s.title}`}
                        className={`cinema-thumb-card ${isMobile ? 'cinema-thumb-card--pill' : ''} ${isActive ? 'active' : ''}`}
                        onClick={() => goToSlide(idx)}
                      >
                        {!isMobile && (
                          <>
                            <SafeImage
                              url={s.imageUrl}
                              fallbackUrl={s.fallbackUrl}
                              alt={s.title}
                              source={s.source}
                              kind={s.kind}
                              maxWidth={160}
                              fetchPriority="low"
                              className="cinema-thumb-img"
                            />
                            <span className="cinema-thumb-scrim" />
                          </>
                        )}
                        <span className="cinema-thumb-label">{s.shortLabel}</span>
                        {isActive && (
                          <span className="cinema-thumb-progress" aria-hidden="true">
                            <span
                              className="cinema-thumb-progress-fill"
                              style={{ transform: `scaleX(${Math.min(progress, 100) / 100})` }}
                            />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Bottom slim progress bar across the card */}
            {slides.length > 1 && (
              <div className="cinema-progress-track" aria-hidden="true">
                <div
                  className="cinema-progress-fill"
                  style={{ transform: `scaleX(${Math.min(progress, 100) / 100})` }}
                />
              </div>
            )}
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
