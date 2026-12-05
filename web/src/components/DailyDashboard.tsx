import { ExternalLink, Sparkles } from 'lucide-react';
import { SiteDataBundle } from '../services/dataService';
import { rankItems, UserProfile } from '../services/profileService';
import { SafeImage } from './SafeImage';
import { TopWidgetDashboard } from './TopWidgetDashboard';

interface Props {
  data: SiteDataBundle;
  profile: UserProfile;
}

export function DailyDashboard({ data, profile }: Props) {
  const rankedNews = rankItems(data.news?.data.items ?? [], profile);
  const rankedHn = rankItems(data.hacker_news?.data.items ?? [], profile);
  const combined = [...rankedNews, ...rankedHn].sort((a, b) => b._score - a._score);

  const heroNews =
    profile.heroFocus === 'hacker_news'
      ? rankedHn[0] ?? rankedNews[0]
      : profile.heroFocus === 'news'
        ? rankedNews[0] ?? rankedHn[0]
        : combined[0];

  const showNasaHero = profile.heroFocus === 'nasa' && data.nasa;
  const secondaryHeadlines = combined.filter((item) => item.id !== heroNews?.id).slice(0, 4);

  return (
    <>
      {/* Top Glanceable Tooltip-Style Widget Dashboard */}
      <TopWidgetDashboard data={data} />

      {/* Editorial Lead Hero + Ranked Headlines Rail */}
      <section className="dashboard-grid" aria-label="تیتر اصلی و برگزیده‌های امروز">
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

        {/* Ranked Secondary Headlines Rail */}
        <aside className="rail-column" aria-label="سرتیترهای برگزیده امروز">
          <div className="widget-label" style={{ marginBottom: '0.15rem' }}>
            <span>سرتیترهای برگزیدهٔ امروز</span>
            <span>بر اساس پروفایل شما</span>
          </div>

          {secondaryHeadlines.length > 0 ? (
            secondaryHeadlines.map((item) => (
              <article key={item.id} className="rail-widget">
                <div className="kicker-row" style={{ marginBottom: '0.25rem' }}>
                  <span className="kicker-tag">{item.category}</span>
                  <span>{item.source}</span>
                </div>
                <a href={item.url} target="_blank" rel="noreferrer" className="rail-headline-link">
                  {item.title}
                </a>
                {item.key_points[0] && (
                  <p style={{ margin: '0.35rem 0 0', fontSize: '0.8rem', color: 'var(--ink-muted)', lineHeight: 1.65 }}>
                    {item.key_points[0]}
                  </p>
                )}
              </article>
            ))
          ) : (
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
              بخش‌های کامل روز را در پایین صفحه ببینید.
            </p>
          )}
        </aside>
      </section>
    </>
  );
}
