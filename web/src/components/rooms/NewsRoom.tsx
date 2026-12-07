import { useMemo, useState } from 'react';
import { Bookmark, ExternalLink, Newspaper, TrendingDown, TrendingUp, Trophy } from 'lucide-react';
import { MarketsEnvelope, NewsEnvelope, SportsEnvelope } from '../../schemas/dataSchemas';
import { BookmarkItem } from '../../services/bookmarksService';
import { rankItems, UserProfile } from '../../services/profileService';
import { MiniChart } from '../MiniChart';
import { SafeImage } from '../SafeImage';

interface NewsRoomProps {
  news: NewsEnvelope | null;
  markets: MarketsEnvelope | null;
  sports: SportsEnvelope | null;
  profile: UserProfile;
  loading: boolean;
  bookmarks: BookmarkItem[];
  onToggleBookmark: (item: Omit<BookmarkItem, 'savedAt'>) => void;
}

export function NewsRoom({
  news,
  markets,
  sports,
  profile,
  loading,
  bookmarks,
  onToggleBookmark,
}: NewsRoomProps) {
  const [cat, setCat] = useState('all');
  const [query, setQuery] = useState('');
  const isSaved = (id: string) => bookmarks.some((b) => b.id === id);

  const categories = useMemo(() => {
    const items = news?.data.items ?? [];
    const cats = Array.from(new Set(items.map((i) => i.category)));
    return ['all', ...cats];
  }, [news]);

  const filtered = useMemo(() => {
    const ranked = rankItems(news?.data.items ?? [], profile);
    // Prioritize Iranian Persian news first
    const ordered = [...ranked].sort((a, b) => {
      const aFa = a.lang === 'fa' ? 1 : 0;
      const bFa = b.lang === 'fa' ? 1 : 0;
      if (aFa !== bFa) return bFa - aFa;
      const aImg = a.image?.url ? 1 : 0;
      const bImg = b.image?.url ? 1 : 0;
      return bImg - aImg;
    });
    return ordered.filter((item) => {
      if (cat !== 'all' && item.category !== cat) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return `${item.title} ${item.summary} ${item.source} ${item.category}`.toLowerCase().includes(q);
      }
      return true;
    });
  }, [news, profile, cat, query]);

  if (loading && !news) {
    return <div className="room-loading">در حال بارگذاری اخبار ایران و جهان...</div>;
  }

  return (
    <div className="room-stack">
      {/* Iran Gold, Silver, USD + Crypto Market Charts Strip */}
      {markets && (markets.data.items.length > 0 || (markets.data.crypto && markets.data.crypto.length > 0)) && (
        <section className="room-section" aria-label="نمودار قیمت بازار ایران و رمزارزها">
          <div className="room-section-head">
            <div className="room-head-stack">
              <span className="kicker-tag">IRAN MARKETS & CRYPTO · روند نموداری</span>
              <h2 className="room-heading">
                <TrendingUp size={20} /> نبض بازار ارز، طلا و رمزارزها
              </h2>
            </div>
            <span className="source-pill">{markets.data.source}</span>
          </div>
          {[
            { title: 'بازار ایران (دلار، طلا، سکه، نقره)', list: markets.data.items },
            { title: 'بازار رمزارزها (۷ روز اخیر · USD)', list: markets.data.crypto || [] },
          ]
            .filter((g) => g.list.length > 0)
            .map((group) => (
              <div key={group.title} style={{ marginBottom: '1.1rem' }}>
                <h3 className="sub-kicker">{group.title}</h3>
                <div className="markets-grid-4">
                  {group.list.map((item) => {
                    const isUp = item.direction === 'up';
                    const isDown = item.direction === 'down';
                    const strokeColor = isUp ? '#4ADE80' : isDown ? '#F87171' : 'var(--accent-mark)';
                    const formattedPrice =
                      item.unit === 'دلار'
                        ? `$${item.price.toLocaleString('en-US', {
                            minimumFractionDigits: item.price < 10 ? 3 : 2,
                            maximumFractionDigits: item.price < 10 ? 3 : 2,
                          })}`
                        : item.price.toLocaleString('fa-IR');
                    const chartPoints = item.history.map((pt) => ({
                      label: pt.date.slice(5),
                      value: pt.value,
                    }));
                    return (
                      <article key={`${group.title}-${item.id}`} className="intel-card market-card">
                        <div className="intel-card-top">
                          <span className="market-name">{item.name}</span>
                          <span className={`market-delta ${isUp ? 'up' : isDown ? 'down' : ''}`}>
                            {isUp ? <TrendingUp size={12} /> : isDown ? <TrendingDown size={12} /> : null}
                            <span className="mono">
                              {item.change_pct > 0 ? '+' : ''}
                              {item.change_pct}%
                            </span>
                          </span>
                        </div>
                        <div className="market-price-row">
                          <strong className="market-price">{formattedPrice}</strong>
                          {item.unit !== 'دلار' && <span className="market-unit">{item.unit}</span>}
                        </div>
                        <MiniChart points={chartPoints} color={strokeColor} height={50} />
                        <div className="market-foot">
                          <span>{item.updated_jalali}</span>
                          <span>{item.source}</span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            ))}
        </section>
      )}

      <section className="room-section">
        <div className="room-section-head">
          <div className="room-head-stack">
            <span className="kicker-tag">IRAN & WORLD NEWS · اولویت با خبرگزاری‌های ایرانی و مصور</span>
            <h2 className="room-heading">
              <Newspaper size={20} /> گزیدهٔ اخبار امروز
            </h2>
          </div>
          <input
            type="search"
            className="search-input"
            placeholder="جستجو در تیترها و منابع..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="chip-list" style={{ marginBottom: '1.15rem' }}>
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              className={`chip ${cat === c ? 'active' : ''}`}
              onClick={() => setCat(c)}
            >
              {c === 'all' ? 'همه اخبار' : c}
            </button>
          ))}
        </div>

        {filtered.length > 0 ? (
          <div className="editorial-grid-3">
            {filtered.map((item) => {
              const id = `news:${item.url}`;
              return (
                <article key={id} className="video-card">
                  <a href={item.url} target="_blank" rel="noreferrer" className="video-thumb-wrap">
                    <SafeImage
                      url={item.image?.url}
                      fallbackUrl={item.image?.fallback_url}
                      alt={item.title}
                      source={item.source}
                      kind="news"
                      className="video-thumb"
                    />
                    <span className="video-new-badge">{item.source}</span>
                  </a>
                  <div className="video-body">
                    <div className="intel-card-top">
                      <span className="source-pill">{item.category}</span>
                      <button
                        type="button"
                        className={`bookmark-btn ${isSaved(id) ? 'saved' : ''}`}
                        aria-label="ذخیره خبر"
                        onClick={() =>
                          onToggleBookmark({
                            id,
                            title: item.title,
                            url: item.url,
                            source: item.source || 'News',
                            kind: 'news',
                          })
                        }
                      >
                        <Bookmark size={14} fill={isSaved(id) ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                    <h3 className="intel-card-title" dir="auto">
                      <a href={item.url} target="_blank" rel="noreferrer">
                        {item.title}
                      </a>
                    </h3>
                    {item.summary && (
                      <p className="intel-card-desc" dir="auto">
                        {item.summary}
                      </p>
                    )}
                    <a href={item.url} target="_blank" rel="noreferrer" className="tg-open-link">
                      مطالعهٔ خبر کامل <ExternalLink size={12} />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="empty-state">خبری با این فیلتر پیدا نشد.</div>
        )}
      </section>

      {sports && sports.data.groups.length > 0 && (
        <section className="room-section">
          <div className="room-section-head">
            <div className="room-head-stack">
              <span className="kicker-tag">SPORTS · نتایج نهایی</span>
              <h2 className="room-heading">
                <Trophy size={20} /> نتایج ورزشی
              </h2>
            </div>
          </div>
          <div className="editorial-grid-3">
            {sports.data.groups.map((group) => (
              <div key={group.label} className="intel-card">
                <h3 className="intel-card-title">{group.label}</h3>
                <div className="compact-list">
                  {group.matches.map((m) => (
                    <div key={m.id} className="hf-model-meta">
                      <span>{m.home}</span>
                      <strong className="mono">
                        {m.home_score} – {m.away_score}
                      </strong>
                      <span>{m.away}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
