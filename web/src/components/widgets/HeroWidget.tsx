import { Button, Card, Space, Tag, Tooltip } from 'antd';
import { ExternalLink, Sparkles } from 'lucide-react';
import { SiteDataBundle } from '../../services/dataService';
import { rankItems, UserProfile } from '../../services/profileService';
import { SafeImage } from '../SafeImage';

interface Props {
  data: SiteDataBundle;
  profile: UserProfile;
}

export function HeroWidget({ data, profile }: Props) {
  const rankedNews = rankItems(data.news?.data.items ?? [], profile);
  const rankedHn = rankItems(data.hacker_news?.data.items ?? [], profile);

  const heroNews =
    profile.heroFocus === 'hacker_news'
      ? rankedHn[0] ?? rankedNews[0]
      : profile.heroFocus === 'news'
        ? rankedNews[0] ?? rankedHn[0]
        : [...rankedNews, ...rankedHn].sort((a, b) => b._score - a._score)[0];

  const showNasaHero = profile.heroFocus === 'nasa' && data.nasa;

  if (showNasaHero && data.nasa) {
    return (
      <Card styles={{ body: { padding: '20px 22px' } }}>
        <div className="hero-split">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <Space wrap size={6}>
              <Tag color="processing" style={{ margin: 0 }}>منتخب نجومی روز</Tag>
              <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                NASA APOD · {data.nasa.data.date}
              </span>
            </Space>
            <h1 className="hero-title">{data.nasa.data.title}</h1>
            <p className="hero-summary">{data.nasa.data.explanation}</p>
            <div className="hero-footer">
              <span>{data.nasa.data.copyright}</span>
              <Button type="primary" href={data.nasa.data.source_url} target="_blank" rel="noreferrer" size="small">
                مشاهده در ناسا <ExternalLink size={12} />
              </Button>
            </div>
          </div>
          <div className="hero-media">
            <SafeImage
              url={data.nasa.data.image?.url}
              fallbackUrl={data.nasa.data.image?.fallback_url}
              alt={data.nasa.data.title}
              source={data.nasa.data.copyright}
            />
          </div>
        </div>
      </Card>
    );
  }

  if (!heroNews) {
    return (
      <Card>
        <p className="hero-summary">مطلبی برای نمایش در بخش Hero آماده نیست.</p>
      </Card>
    );
  }

  return (
    <Card className="hero-widget-card" styles={{ body: { padding: '20px 22px', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' } }}>
      <div className={heroNews.image?.url ? 'hero-split' : ''}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
          <Space wrap size={6} align="center">
            <span className="kicker-tag">{heroNews.category}</span>
            <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>{heroNews.source}</span>
            {heroNews._matched.length > 0 && (
              <Tooltip title="این خبر به دلیل تطابق با علاقه‌مندی‌ها یا کلیدواژه‌های پروفایل شما در صدر قرار گرفته است">
                <Tag style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Sparkles size={11} /> {heroNews._matched.join(' · ')}
                </Tag>
              </Tooltip>
            )}
          </Space>

          <h1 className="hero-title">{heroNews.title}</h1>
          <p className="hero-summary">{heroNews.summary}</p>

          {heroNews.key_points.length > 0 && (
            <ul className="key-points">
              {heroNews.key_points.map((pt, i) => (
                <li key={i}>{pt}</li>
              ))}
            </ul>
          )}

          <div className="hero-footer">
            <span>{profile.name ? `برگزیده برای ${profile.name}` : 'برگزیدهٔ امروز بر اساس پروفایل شما'}</span>
            <Button type="primary" href={heroNews.url} target="_blank" rel="noreferrer" size="small">
              مطالعهٔ منبع اصلی <ExternalLink size={12} />
            </Button>
          </div>
        </div>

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
      </div>
    </Card>
  );
}
