import { Cloud, ExternalLink, Music, Sparkles, Telescope } from 'lucide-react';
import { SiteDataBundle } from '../services/dataService';
import { rankItems, UserProfile } from '../services/profileService';
import { SafeImage } from './SafeImage';

interface Props {
  data: SiteDataBundle;
  profile: UserProfile;
}

export function DailyDashboard({ data, profile }: Props) {
  const rankedNews = rankItems(data.news?.data.items ?? [], profile);
  const rankedHn = rankItems(data.hacker_news?.data.items ?? [], profile);

  const heroNews =
    profile.heroFocus === 'hacker_news'
      ? rankedHn[0] ?? rankedNews[0]
      : profile.heroFocus === 'news'
        ? rankedNews[0] ?? rankedHn[0]
        : [...rankedNews, ...rankedHn].sort((a, b) => b._score - a._score)[0];

  const showNasaHero = profile.heroFocus === 'nasa' && data.nasa;
  const featuredTrack = data.music?.data.featured || data.music?.data.chart[0] || data.music?.data.new_releases[0];

  return (
    <section className="dashboard-grid" aria-label="داشبورد روزانه">
      {/* Primary Asymmetric Hero */}
      <article className="hero-column">
        {showNasaHero && data.nasa ? (
          <>
            <div className="kicker-row">
              <span className="kicker-tag">منتخب نجومی روز</span>
              <span>NASA APOD · {data.nasa.data.date}</span>
            </div>
            <h1 className="hero-title">{data.nasa.data.title}</h1>
            <div className="hero-media">
              <SafeImage
                url={data.nasa.data.image?.url}
                fallbackUrl={data.nasa.data.image?.fallback_url}
                alt={data.nasa.data.title}
                source={data.nasa.data.copyright}
              />
            </div>
            <p className="hero-summary">{data.nasa.data.explanation}</p>
            <div className="hero-footer">
              <span>{data.nasa.data.copyright}</span>
              <a href={data.nasa.data.source_url} target="_blank" rel="noreferrer" className="btn-ghost">
                مشاهده در ناسا <ExternalLink size={13} />
              </a>
            </div>
          </>
        ) : heroNews ? (
          <>
            <div className="kicker-row">
              <span className="kicker-tag">{heroNews.category}</span>
              <span>{heroNews.source}</span>
              {heroNews._matched.length > 0 && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                  <Sparkles size={12} /> مرتبط با: {heroNews._matched.join(' · ')}
                </span>
              )}
            </div>
            <h1 className="hero-title">{heroNews.title}</h1>
            {heroNews.image?.url && (
              <div className="hero-media">
                <SafeImage
                  url={heroNews.image.url}
                  fallbackUrl={heroNews.image.fallback_url}
                  alt={heroNews.image.alt || heroNews.title}
                  source={heroNews.source}
                />
              </div>
            )}
            <p className="hero-summary">{heroNews.summary}</p>
            {heroNews.key_points.length > 0 && (
              <ul className="key-points">
                {heroNews.key_points.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            )}
            <div className="hero-footer">
              <span>{profile.name ? `چیده‌شده برای ${profile.name}` : 'برگزیدهٔ امروز بر اساس پروفایل شما'}</span>
              <a href={heroNews.url} target="_blank" rel="noreferrer" className="btn-solid">
                مطالعهٔ منبع اصلی <ExternalLink size={13} />
              </a>
            </div>
          </>
        ) : (
          <p className="hero-summary">مطلبی برای نمایش در بخش Hero آماده نیست.</p>
        )}
      </article>

      {/* Secondary Editorial Rail (Weather, Calendar, Music, NASA Preview) */}
      <aside className="rail-column" aria-label="ویجت‌های خلاصه روز">
        {data.weather && (
          <div className="rail-widget">
            <div className="widget-label">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <Cloud size={14} /> آب‌وهوای {data.weather.data.city}
              </span>
              {data.weather.metadata.fallback_used && <span className="fallback-badge">نسخهٔ قبلی</span>}
            </div>
            <div className="weather-now">
              <span className="weather-temp mono">{Math.round(data.weather.data.current.temp)}°C</span>
              <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>{data.weather.data.current.description}</span>
            </div>
            <div className="weather-meta">
              <span>رطوبت: {data.weather.data.current.humidity}٪</span>
              <span>باد: {data.weather.data.current.wind_speed} m/s</span>
            </div>
            {data.weather.data.forecast.length > 0 && (
              <div className="forecast-strip">
                {data.weather.data.forecast.slice(0, 4).map((slot, idx) => (
                  <div key={idx} className="forecast-slot">
                    <span className="mono">{slot.local_time.split('، ')[1] || slot.local_time}</span>
                    <strong className="mono">{Math.round(slot.temp)}°</strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {data.calendar && (
          <div className="rail-widget">
            <div className="widget-label">
              <span>تقویم امروز</span>
              <span>{data.calendar.data.is_holiday ? 'تعطیل رسمی' : 'روز عادی'}</span>
            </div>
            <div className="calendar-day">{data.calendar.data.date_jalali}</div>
            <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
              {data.calendar.data.date_gregorian}
            </div>
            {data.calendar.data.events.length > 0 && (
              <ul className="calendar-events">
                {data.calendar.data.events.slice(0, 3).map((ev, idx) => (
                  <li key={idx}>• {ev}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {featuredTrack && (
          <div className="rail-widget">
            <div className="widget-label">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <Music size={14} /> پیشنهاد موسیقی روز
              </span>
              <span>{featuredTrack.source}</span>
            </div>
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
                <div className="ltr" style={{ fontWeight: 700, fontSize: '0.92rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {featuredTrack.title}
                </div>
                <div className="ltr" style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginBottom: '0.4rem' }}>
                  {featuredTrack.artist}
                </div>
                <a href={featuredTrack.url} target="_blank" rel="noreferrer" className="expand-btn">
                  شنیدن ترک <ExternalLink size={12} />
                </a>
              </div>
            </div>
          </div>
        )}

        {data.nasa && !showNasaHero && (
          <div className="rail-widget">
            <div className="widget-label">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <Telescope size={14} /> منتخب نجومی ناسا
              </span>
              <a href="#section-nasa" className="expand-btn">
                مشاهده
              </a>
            </div>
            <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>{data.nasa.data.title}</div>
          </div>
        )}
      </aside>
    </section>
  );
}
