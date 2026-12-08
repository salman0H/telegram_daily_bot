import { useMemo, useState } from 'react';
import { Bookmark, ExternalLink, Eye, Radio } from 'lucide-react';
import { TelegramEnvelope } from '../../schemas/dataSchemas';
import { BookmarkItem } from '../../services/bookmarksService';
import { SafeImage } from '../SafeImage';

interface FeedsRoomProps {
  telegram: TelegramEnvelope | null;
  loading: boolean;
  bookmarks: BookmarkItem[];
  onToggleBookmark: (item: Omit<BookmarkItem, 'savedAt'>) => void;
}

const TG_CATEGORY_LABELS: Record<string, string> = {
  all: 'همه کانال‌ها',
  jobs: 'کاریابی و استخدام',
  dev: 'برنامه‌نویسی و لینوکس',
  tech: 'تکنولوژی',
  culture_fun: 'فرهنگ، پادکست و طنز',
};

const PAGE_SIZE = 9;

export function FeedsRoom({ telegram, loading, bookmarks, onToggleBookmark }: FeedsRoomProps) {
  const [cat, setCat] = useState('all');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const isSaved = (id: string) => bookmarks.some((b) => b.id === id);

  const items = useMemo(() => {
    const all = telegram?.data.items || [];
    return all.filter((post) => {
      if (cat !== 'all' && post.category !== cat) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          post.text.toLowerCase().includes(q) ||
          post.channel_name.toLowerCase().includes(q) ||
          post.username.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [telegram, cat, query]);

  const visibleItems = useMemo(() => items.slice(0, visibleCount), [items, visibleCount]);
  const remaining = items.length - visibleItems.length;

  if (loading && !telegram) {
    return <div className="room-loading">در حال بارگذاری پست‌های کانال‌های تلگرام...</div>;
  }

  return (
    <div className="room-stack">
      <section className="room-section">
        <div className="room-section-head">
          <div className="room-head-stack">
            <span className="kicker-tag">TELEGRAM DIGEST · بدون تبلیغات و پیام‌های تکراری</span>
            <h2 className="room-heading">
              <Radio size={20} /> گزیدهٔ {telegram?.data.channels_checked ?? 18} کانال منتخب تلگرام
            </h2>
          </div>
          <input
            type="search"
            className="search-input"
            placeholder="جستجو در پست‌های تلگرام..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
          />
        </div>

        <div className="chip-list" style={{ marginBottom: '1.15rem' }}>
          {Object.entries(TG_CATEGORY_LABELS).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`chip ${cat === key ? 'active' : ''}`}
              onClick={() => {
                setCat(key);
                setVisibleCount(PAGE_SIZE);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {visibleItems.length > 0 ? (
          <>
            <div className="editorial-grid-3">
              {visibleItems.map((post) => {
              const id = `tg:${post.id}`;
              return (
                <article key={id} className="intel-card tg-card">
                  <div className="intel-card-top">
                    <span className="source-pill">
                      {post.channel_name} <span className="ltr">@{post.username}</span>
                    </span>
                    <div className="intel-card-meta-right">
                      {post.views && (
                        <span className="mono views-pill">
                          <Eye size={11} /> {post.views}
                        </span>
                      )}
                      <button
                        type="button"
                        className={`bookmark-btn ${isSaved(id) ? 'saved' : ''}`}
                        aria-label="ذخیره پست"
                        onClick={() =>
                          onToggleBookmark({
                            id,
                            title: post.title || post.channel_name,
                            url: post.url,
                            source: `@${post.username}`,
                            kind: 'telegram',
                          })
                        }
                      >
                        <Bookmark size={14} fill={isSaved(id) ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                  </div>
                  <div className="tg-media-frame">
                    <SafeImage
                      url={post.image_url}
                      alt={post.title || post.channel_name}
                      source={post.channel_name}
                      kind="telegram"
                      className="tg-thumb-contain"
                    />
                  </div>
                  <p className="tg-post-text" dir="auto">
                    {post.text}
                  </p>
                  <a
                    href={post.url}
                    target="_blank"
                    rel="noreferrer"
                    className="tg-open-link"
                    aria-label={`مشاهده پست ${post.channel_name} در تلگرام`}
                  >
                    مشاهده در تلگرام <ExternalLink size={12} />
                  </a>
                </article>
              );
            })}
            </div>
            {remaining > 0 && (
              <div className="feeds-load-more-wrap">
                <button
                  type="button"
                  className="btn-ghost feeds-load-more-btn"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                >
                  نمایش {Math.min(remaining, PAGE_SIZE)} پست دیگر ({remaining} باقی‌مانده)
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="empty-state">پست غیرتبلیغاتی تازه‌ای برای این فیلتر یافت نشد.</div>
        )}
      </section>
    </div>
  );
}
