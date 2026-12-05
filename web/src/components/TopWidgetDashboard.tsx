import { useEffect, useRef, useState } from 'react';
import { Calendar, Cloud, ExternalLink, Info, Music, Telescope } from 'lucide-react';
import { SiteDataBundle } from '../services/dataService';
import { SafeImage } from './SafeImage';

interface Props {
  data: SiteDataBundle;
}

type WidgetId = 'calendar' | 'weather' | 'nasa' | 'music';

export function TopWidgetDashboard({ data }: Props) {
  const [openId, setOpenId] = useState<WidgetId | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenId(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenId(null);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const toggle = (id: WidgetId) => setOpenId((prev) => (prev === id ? null : id));

  const featuredTrack =
    data.music?.data.featured || data.music?.data.chart[0] || data.music?.data.new_releases[0];
  const calendar = data.calendar?.data;
  const weather = data.weather?.data;
  const nasa = data.nasa?.data;

  const eventCount = calendar?.events.length ?? 0;

  return (
    <section ref={containerRef} className="widget-dashboard" aria-label="داشبورد ویجت‌های سریع امروز">
      {/* 1. Calendar & Historical Events Tooltip Widget */}
      {calendar && (
        <div
          className={`tip-widget ${openId === 'calendar' ? 'is-open' : ''}`}
          onMouseEnter={() => setOpenId('calendar')}
          onMouseLeave={() => setOpenId((prev) => (prev === 'calendar' ? null : prev))}
        >
          <button
            type="button"
            className="tip-trigger"
            aria-expanded={openId === 'calendar'}
            onClick={() => toggle('calendar')}
          >
            <div className="tip-head">
              <span className="tip-label">
                <Calendar size={14} /> تقویم و مناسبت‌ها
              </span>
              <span className={`tip-badge ${calendar.is_holiday ? 'holiday' : ''}`}>
                {calendar.is_holiday ? 'تعطیل' : eventCount > 0 ? `${eventCount} مناسبت` : 'روز عادی'}
              </span>
            </div>
            <div className="tip-value">{calendar.date_jalali}</div>
            <div className="tip-sub">
              <span className="mono">{calendar.date_gregorian}</span>
              <span className="tip-hint">
                <Info size={11} /> جزئیات
              </span>
            </div>
          </button>

          <div className="tip-popover" role="tooltip">
            <div className="tip-popover-title">
              <span>وقایع و مناسبت‌های امروز</span>
              <span className="mono">{calendar.date_gregorian}</span>
            </div>
            <div className="tip-popover-meta">
              <span>وضعیت: {calendar.is_holiday ? 'تعطیل رسمی طبق منبع' : 'تعطیلی ثبت نشده'}</span>
              <span className="mono">{calendar.timezone}</span>
            </div>
            {calendar.events.length > 0 ? (
              <ul className="tip-list">
                {calendar.events.map((ev, idx) => (
                  <li key={idx}>{ev}</li>
                ))}
              </ul>
            ) : (
              <p className="tip-empty">مناسبت تاریخی یا رسمی برای امروز در منبع ثبت نشده است.</p>
            )}
            <div className="tip-popover-foot">
              <span>منبع: {calendar.source}</span>
              {data.calendar?.metadata.fallback_used && <span className="fallback-badge">نسخهٔ قبلی</span>}
            </div>
          </div>
        </div>
      )}

      {/* 2. Weather Tooltip Widget */}
      {weather && (
        <div
          className={`tip-widget ${openId === 'weather' ? 'is-open' : ''}`}
          onMouseEnter={() => setOpenId('weather')}
          onMouseLeave={() => setOpenId((prev) => (prev === 'weather' ? null : prev))}
        >
          <button
            type="button"
            className="tip-trigger"
            aria-expanded={openId === 'weather'}
            onClick={() => toggle('weather')}
          >
            <div className="tip-head">
              <span className="tip-label">
                <Cloud size={14} /> آب‌وهوای {weather.city}
              </span>
              <span className="tip-badge">{weather.current.description}</span>
            </div>
            <div className="tip-value mono">{Math.round(weather.current.temp)}°C</div>
            <div className="tip-sub">
              <span>رطوبت {weather.current.humidity}٪ · باد {weather.current.wind_speed} m/s</span>
              <span className="tip-hint">
                <Info size={11} /> ۱۲ ساعت آینده
              </span>
            </div>
          </button>

          <div className="tip-popover" role="tooltip">
            <div className="tip-popover-title">
              <span>پیش‌بینی ۱۲ ساعت آینده · {weather.city}</span>
              <span className="mono">{Math.round(weather.current.temp)}°C</span>
            </div>
            <div className="tip-popover-meta">
              {weather.current.feels_like != null && (
                <span>دمای محسوس: {Math.round(weather.current.feels_like)}°C</span>
              )}
              <span>رطوبت: {weather.current.humidity}٪</span>
              <span>باد: {weather.current.wind_speed} m/s</span>
            </div>
            {weather.forecast.length > 0 && (
              <div className="forecast-strip" style={{ marginTop: '0.6rem' }}>
                {weather.forecast.slice(0, 4).map((slot, idx) => (
                  <div key={idx} className="forecast-slot">
                    <span className="mono">{slot.local_time.split('، ')[1] || slot.local_time}</span>
                    <strong className="mono">{Math.round(slot.temp)}°</strong>
                    <span style={{ fontSize: '0.66rem', color: 'var(--ink-muted)' }}>{slot.description}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="tip-popover-foot">
              <span>منبع: {weather.source}</span>
              {data.weather?.metadata.fallback_used && <span className="fallback-badge">نسخهٔ قبلی</span>}
            </div>
          </div>
        </div>
      )}

      {/* 3. NASA Space Date Tooltip Widget */}
      {nasa && (
        <div
          className={`tip-widget ${openId === 'nasa' ? 'is-open' : ''}`}
          onMouseEnter={() => setOpenId('nasa')}
          onMouseLeave={() => setOpenId((prev) => (prev === 'nasa' ? null : prev))}
        >
          <button
            type="button"
            className="tip-trigger"
            aria-expanded={openId === 'nasa'}
            onClick={() => toggle('nasa')}
          >
            <div className="tip-head">
              <span className="tip-label">
                <Telescope size={14} /> رصد روز ناسا
              </span>
              <span className="tip-badge mono">{nasa.date}</span>
            </div>
            <div className="tip-value tip-clamp">{nasa.title}</div>
            <div className="tip-sub">
              <span>NASA APOD</span>
              <span className="tip-hint">
                <Info size={11} /> پیش‌نمایش
              </span>
            </div>
          </button>

          <div className="tip-popover" role="tooltip">
            <div className="tip-popover-title">
              <span>{nasa.title}</span>
              <span className="mono">{nasa.date}</span>
            </div>
            {nasa.image?.url && (
              <div className="tip-thumb">
                <SafeImage
                  url={nasa.image.url}
                  fallbackUrl={nasa.image.fallback_url}
                  alt={nasa.title}
                  source={nasa.copyright}
                />
              </div>
            )}
            <p className="tip-text">{nasa.explanation.slice(0, 220)}{nasa.explanation.length > 220 ? '…' : ''}</p>
            <div className="tip-popover-foot">
              <span>{nasa.copyright}</span>
              <a href="#section-nasa" className="expand-btn" onClick={() => setOpenId(null)}>
                مشاهدهٔ کامل
              </a>
            </div>
          </div>
        </div>
      )}

      {/* 4. Daily Music Tooltip Widget */}
      {featuredTrack && (
        <div
          className={`tip-widget ${openId === 'music' ? 'is-open' : ''}`}
          onMouseEnter={() => setOpenId('music')}
          onMouseLeave={() => setOpenId((prev) => (prev === 'music' ? null : prev))}
        >
          <button
            type="button"
            className="tip-trigger"
            aria-expanded={openId === 'music'}
            onClick={() => toggle('music')}
          >
            <div className="tip-head">
              <span className="tip-label">
                <Music size={14} /> ترک پیشنهادی روز
              </span>
              <span className="tip-badge">{featuredTrack.source}</span>
            </div>
            <div className="tip-value ltr tip-clamp">{featuredTrack.title}</div>
            <div className="tip-sub">
              <span className="ltr tip-clamp">{featuredTrack.artist}</span>
              <span className="tip-hint">
                <Info size={11} /> پخش
              </span>
            </div>
          </button>

          <div className="tip-popover tip-popover-end" role="tooltip">
            <div className="music-mini">
              <div className="music-mini-cover">
                <SafeImage
                  url={featuredTrack.image?.url}
                  fallbackUrl={featuredTrack.image?.fallback_url}
                  alt={featuredTrack.title}
                  placeholderLabel="♪"
                />
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="ltr" style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                  {featuredTrack.title}
                </div>
                <div className="ltr" style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginBottom: '0.45rem' }}>
                  {featuredTrack.artist}
                </div>
                <a href={featuredTrack.url} target="_blank" rel="noreferrer" className="btn-solid" style={{ padding: '0.28rem 0.65rem', fontSize: '0.76rem' }}>
                  شنیدن در {featuredTrack.source} <ExternalLink size={12} />
                </a>
              </div>
            </div>
            <div className="tip-popover-foot" style={{ marginTop: '0.7rem' }}>
              <span>{data.music?.data.new_releases.length ?? 0} انتشار تازهٔ دیگر در پایین صفحه</span>
              <a href="#section-music" className="expand-btn" onClick={() => setOpenId(null)}>
                بخش موسیقی
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
