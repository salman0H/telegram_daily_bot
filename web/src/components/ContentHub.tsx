import { useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  MessageSquare,
  Music,
  Newspaper,
  Sparkles,
  Telescope,
  Trophy,
  Volume2,
} from 'lucide-react';
import { SiteDataBundle } from '../services/dataService';
import { rankItems, UserProfile } from '../services/profileService';
import { MarkdownView } from './MarkdownView';
import { SafeImage } from './SafeImage';

interface Props {
  data: SiteDataBundle;
  profile: UserProfile;
  activeCategory: string;
  searchQuery: string;
  onResetFilters: () => void;
}

export function ContentHub({ data, profile, activeCategory, searchQuery, onResetFilters }: Props) {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [hafezOpen, setHafezOpen] = useState(false);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const isVisible = (sectionId: string) => !profile.hiddenSections.includes(sectionId);
  const query = searchQuery.trim().toLowerCase();

  const filteredNews = useMemo(() => {
    const ranked = rankItems(data.news?.data.items ?? [], profile);
    return ranked.filter((item) => {
      const catOk =
        activeCategory === 'all' ||
        activeCategory === 'news' ||
        item.category === activeCategory ||
        item.topics.includes(activeCategory);
      if (!catOk) return false;
      if (!query) return true;
      return `${item.title} ${item.original_title} ${item.summary} ${item.category} ${item.topics.join(' ')}`
        .toLowerCase()
        .includes(query);
    });
  }, [data.news, profile, activeCategory, query]);

  const filteredHn = useMemo(() => {
    const ranked = rankItems(data.hacker_news?.data.items ?? [], profile);
    return ranked.filter((item) => {
      const catOk =
        activeCategory === 'all' ||
        activeCategory === 'hacker_news' ||
        item.topics.includes(activeCategory);
      if (!catOk) return false;
      if (!query) return true;
      return `${item.title} ${item.original_title} ${item.summary} ${item.topics.join(' ')}`
        .toLowerCase()
        .includes(query);
    });
  }, [data.hacker_news, profile, activeCategory, query]);

  const showSectionByFilter = (secId: string) => {
    if (!isVisible(secId)) return false;
    if (activeCategory === 'all') return true;
    return activeCategory === secId;
  };

  const hasAnyFilteredMatch =
    (isVisible('news') && filteredNews.length > 0) ||
    (isVisible('hacker_news') && filteredHn.length > 0) ||
    (activeCategory !== 'news' && activeCategory !== 'hacker_news' && !query);

  const emptyStateJoke = data.fun?.data.jokes[0] || null;
  const emptyStateFact = data.fun?.data.fact || null;

  const playAudio = (url: string) => {
    if (!url) return;
    const audio = new Audio(url);
    audio.play().catch(() => {});
  };

  return (
    <div>
      {/* Easter Egg #3: Friendly Empty State when search/filter matches nothing */}
      {!hasAnyFilteredMatch && (
        <section className="hub-section">
          <div className="empty-state">
            <span className="kicker-tag">موردی با این فیلتر پیدا نشد</span>
            <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>
              عبارت «{searchQuery || activeCategory}» امروز در خبرها نبود؛ ولی دست خالی برنگرد:
            </p>
            {emptyStateJoke ? (
              <p className="ltr" style={{ margin: 0, maxWidth: '520px', fontSize: '0.9rem', fontWeight: 500 }}>
                {emptyStateJoke.text}
              </p>
            ) : emptyStateFact ? (
              <p style={{ margin: 0, maxWidth: '520px', fontSize: '0.9rem' }}>
                {emptyStateFact.text_fa || emptyStateFact.text}
              </p>
            ) : null}
            <button type="button" className="btn-solid" onClick={onResetFilters}>
              نمایش همهٔ مطالب
            </button>
          </div>
        </section>
      )}

      {/* 1. BBC News */}
      {isVisible('news') && data.news && filteredNews.length > 0 && (
        <section id="section-news" className="hub-section">
          <div className="section-header">
            <h2 className="section-title">
              <Newspaper size={18} strokeWidth={1.8} /> مرور خبرها
            </h2>
            <div className="section-meta">
              <span>{data.news.metadata.source.provider}</span>
              {data.news.metadata.fallback_used && <span className="fallback-badge">دادهٔ معتبر قبلی</span>}
            </div>
          </div>

          <div className="news-grid">
            {filteredNews.map((item) => {
              const isOpen = !!expandedIds[item.id];
              const hasImg = Boolean(item.image?.url);
              return (
                <article key={item.id} className={`story-item ${hasImg ? '' : 'story-item--text'}`}>
                  {hasImg && item.image?.url && (
                    <div className="story-media">
                      <SafeImage
                        url={item.image.url}
                        fallbackUrl={item.image.fallback_url}
                        alt={item.image.alt || item.title}
                        source={item.source}
                      />
                    </div>
                  )}
                  <div className="kicker-row">
                    <span className="kicker-tag">{item.category}</span>
                    {item._matched.length > 0 && <span>• {item._matched[0]}</span>}
                  </div>
                  <h3 className="story-title" dir="auto">{item.title}</h3>
                  <p className="story-summary" dir="auto">{item.summary}</p>

                  {item.key_points.length > 0 && (
                    <>
                      <button type="button" className="expand-btn" onClick={() => toggleExpand(item.id)}>
                        {isOpen ? (
                          <>
                            بستن نکات کلیدی <ChevronUp size={14} />
                          </>
                        ) : (
                          <>
                            نکات کلیدی ({item.key_points.length}) <ChevronDown size={14} />
                          </>
                        )}
                      </button>
                      {isOpen && (
                        <ul className="key-points">
                          {item.key_points.map((pt, i) => (
                            <li key={i}>{pt}</li>
                          ))}
                        </ul>
                      )}
                    </>
                  )}

                  <div style={{ marginTop: 'auto', paddingTop: '0.4rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                    <span>{item.source}</span>
                    <a href={item.url} target="_blank" rel="noreferrer" className="expand-btn">
                      منبع <ExternalLink size={12} />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. Hacker News */}
      {isVisible('hacker_news') && data.hacker_news && filteredHn.length > 0 && (
        <section id="section-hn" className="hub-section">
          <div className="section-header">
            <h2 className="section-title">
              <Sparkles size={18} strokeWidth={1.8} /> فناوری و Hacker News
            </h2>
            <div className="section-meta">
              <span>{data.hacker_news.metadata.source.provider}</span>
              {data.hacker_news.metadata.fallback_used && <span className="fallback-badge">دادهٔ معتبر قبلی</span>}
            </div>
          </div>

          <div className="hn-list">
            {filteredHn.map((item) => {
              const isOpen = !!expandedIds[item.id];
              return (
                <article key={item.id} className="hn-row">
                  <div className="hn-stats">
                    <strong className="mono">{item.score ?? '—'}</strong>
                    <span>امتیاز</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    <h3 className="story-title">{item.title}</h3>
                    {item.original_title && item.original_title !== item.title && (
                      <div className="ltr" style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                        {item.original_title}
                      </div>
                    )}
                    <p className="story-summary">{item.summary}</p>
                    {item.key_points.length > 0 && (
                      <>
                        <button type="button" className="expand-btn" onClick={() => toggleExpand(item.id)}>
                          {isOpen ? 'بستن جزئیات' : 'نکات کلیدی'}
                        </button>
                        {isOpen && (
                          <ul className="key-points">
                            {item.key_points.map((pt, i) => (
                              <li key={i}>{pt}</li>
                            ))}
                          </ul>
                        )}
                      </>
                    )}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: '0.2rem' }}>
                      <a href={item.url} target="_blank" rel="noreferrer" className="expand-btn">
                        مطالعهٔ مقاله <ExternalLink size={12} />
                      </a>
                      {item.discussion_url && (
                        <a href={item.discussion_url} target="_blank" rel="noreferrer" className="expand-btn">
                          <MessageSquare size={12} /> گفت‌وگو ({item.comments ?? 0})
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Sports Scoreboard */}
      {showSectionByFilter('sports') && data.sports && !query && (
        <section id="section-sports" className="hub-section">
          <div className="section-header">
            <h2 className="section-title">
              <Trophy size={18} strokeWidth={1.8} /> نتایج نهایی ورزش
            </h2>
            <div className="section-meta">
              <span>Sportradar</span>
              {data.sports.metadata.fallback_used && <span className="fallback-badge">دادهٔ معتبر قبلی</span>}
            </div>
          </div>

          <div className="sports-grid">
            {data.sports.data.groups.map((group) => (
              <div key={group.label} className="scoreboard">
                <div className="scoreboard-head">{group.label}</div>
                {group.matches.map((m) => (
                  <div key={m.id} className="match-row">
                    <div className="ltr" style={{ textAlign: 'right', fontWeight: 600 }}>
                      {m.home}
                    </div>
                    <span className="match-score">
                      {m.home_score} – {m.away_score}
                    </span>
                    <div className="ltr" style={{ textAlign: 'left', fontWeight: 600 }}>
                      {m.away}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. Music Discovery */}
      {showSectionByFilter('music') && data.music && !query && (
        <section id="section-music" className="hub-section">
          <div className="section-header">
            <h2 className="section-title">
              <Music size={18} strokeWidth={1.8} /> موسیقی و انتشارهای تازه
            </h2>
            <div className="section-meta">
              <span>Spotify · iTunes US</span>
              {data.music.metadata.fallback_used && <span className="fallback-badge">دادهٔ معتبر قبلی</span>}
            </div>
          </div>

          {data.music.data.new_releases.length > 0 && (
            <div className="music-releases">
              {data.music.data.new_releases.map((track, idx) => (
                <a key={idx} href={track.url} target="_blank" rel="noreferrer" className="track-tile">
                  <div className="track-cover">
                    <SafeImage
                      url={track.image?.url}
                      fallbackUrl={track.image?.fallback_url}
                      alt={track.title}
                      placeholderLabel="♪"
                    />
                  </div>
                  <div className="ltr" style={{ fontSize: '0.86rem', fontWeight: 700, lineHeight: 1.3 }}>
                    {track.title}
                  </div>
                  <div className="ltr" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                    {track.artist}
                  </div>
                </a>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 5. Learning & Vocabulary */}
      {showSectionByFilter('learning') && (data.learning || data.vocabulary) && !query && (
        <section id="section-learning" className="hub-section">
          <div className="section-header">
            <h2 className="section-title">
              <BookOpen size={18} strokeWidth={1.8} /> یادگیری و مرور واژگان
            </h2>
            <div className="section-meta">
              <span>یادداشت‌های روزانه · بانک واژگان شخصی</span>
            </div>
          </div>

          {data.learning && (
            <div className="learning-grid">
              {data.learning.data.items.map((item) => {
                const isLong = item.summary.length > 420;
                const isExpanded = !!expandedIds[`learn-${item.id}`];
                return (
                  <article key={item.id} className="insight-block">
                    <h3 className="story-title">{item.title}</h3>
                    <MarkdownView content={item.summary} compact={isLong && !isExpanded} />
                    {isLong && (
                      <button
                        type="button"
                        className="expand-btn"
                        onClick={() => toggleExpand(`learn-${item.id}`)}
                      >
                        {isExpanded ? (
                          <>
                            بستن متن کامل <ChevronUp size={14} />
                          </>
                        ) : (
                          <>
                            مطالعهٔ کامل نکته <ChevronDown size={14} />
                          </>
                        )}
                      </button>
                    )}
                    <div style={{ fontSize: '0.84rem', paddingTop: '0.55rem', borderTop: '1px solid var(--rule)' }}>
                      <strong>تمرین امروز: </strong>
                      {item.action}
                    </div>
                    {item.url && (
                      <a href={item.url} target="_blank" rel="noreferrer" className="expand-btn">
                        منبع: {item.source || 'مشاهده'} <ExternalLink size={12} />
                      </a>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {data.vocabulary && (
            <div className="vocab-grid">
              {data.vocabulary.data.items.map((v) => (
                <article key={v.id} className="vocab-card">
                  <div className="vocab-head">
                    <span className="vocab-word">{v.word}</span>
                    {v.audio_url && (
                      <button
                        type="button"
                        className="btn-icon"
                        onClick={() => playAudio(v.audio_url)}
                        title="پخش تلفظ"
                        aria-label={`پخش تلفظ ${v.word}`}
                      >
                        <Volume2 size={14} />
                      </button>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                    {v.ipa && <span className="mono">{v.ipa}</span>}
                    {v.part_of_speech && <span>• {v.part_of_speech}</span>}
                  </div>
                  {v.translation && <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{v.translation}</div>}
                  <p className="ltr" style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                    {v.definition}
                  </p>
                  {v.examples[0] && (
                    <p className="ltr" style={{ margin: 0, fontSize: '0.77rem', color: 'var(--ink-muted)', fontStyle: 'italic' }}>
                      “{v.examples[0]}”
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 6. NASA APOD */}
      {showSectionByFilter('nasa') && data.nasa && !query && (
        <section id="section-nasa" className="hub-section">
          <div className="section-header">
            <h2 className="section-title">
              <Telescope size={18} strokeWidth={1.8} /> منتخب نجومی ناسا (APOD)
            </h2>
            <div className="section-meta">
              <span className="mono">{data.nasa.data.date}</span>
              {data.nasa.metadata.fallback_used && <span className="fallback-badge">دادهٔ معتبر قبلی</span>}
            </div>
          </div>

          <div className="nasa-feature">
            <div className="nasa-media">
              <SafeImage
                url={data.nasa.data.image?.url}
                fallbackUrl={data.nasa.data.image?.fallback_url}
                alt={data.nasa.data.title}
                source={data.nasa.data.copyright}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
              <h3 className="story-title" style={{ fontSize: '1.2rem' }}>
                {data.nasa.data.title}
              </h3>
              <p className="story-summary">{data.nasa.data.explanation}</p>
              <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                اعتبار تصویر: {data.nasa.data.copyright}
              </div>
              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                {data.nasa.data.hd_url && (
                  <a href={data.nasa.data.hd_url} target="_blank" rel="noreferrer" className="btn-solid">
                    نسخهٔ باکیفیت (HD) <ExternalLink size={13} />
                  </a>
                )}
                <a href={data.nasa.data.source_url} target="_blank" rel="noreferrer" className="btn-ghost">
                  صفحهٔ اصلی APOD
                </a>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 7. Daily Hafez — Printed Book Style */}
      {showSectionByFilter('poetry') && data.poetry && !query && (
        <section id="section-poetry" className="hub-section">
          <div className="hafez-page">
            <div className="section-header" style={{ marginBottom: '0.75rem' }}>
              <h2 className="section-title">{data.poetry.data.title}</h2>
              <span className="section-meta">{data.poetry.data.local_date}</span>
            </div>

            <div className="hafez-couplets">
              {data.poetry.data.couplets.map(([first, second], idx) => (
                <div key={idx} className="hafez-couplet">
                  <span>{first}</span>
                  <span>{second}</span>
                </div>
              ))}
            </div>

            {data.poetry.data.explanation && (
              <div style={{ borderTop: '1px solid var(--rule)', paddingTop: '0.85rem' }}>
                <button type="button" className="expand-btn" onClick={() => setHafezOpen((v) => !v)}>
                  {hafezOpen ? (
                    <>
                      بستن توضیح غزل <ChevronUp size={14} />
                    </>
                  ) : (
                    <>
                      مشاهدهٔ توضیح و برداشت ادبی <ChevronDown size={14} />
                    </>
                  )}
                </button>
                {hafezOpen && (
                  <div style={{ marginTop: '0.65rem' }}>
                    <p className="story-summary">{data.poetry.data.explanation}</p>
                    <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                      {data.poetry.data.explanation_label}
                    </span>
                  </div>
                )}
              </div>
            )}

            <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
              <span>منبع: {data.poetry.data.source}</span>
              <a href={data.poetry.data.source_url} target="_blank" rel="noreferrer" className="expand-btn">
                مشاهده در گنجور <ExternalLink size={12} />
              </a>
            </div>
          </div>
        </section>
      )}

      {/* 8. Optional Fun Corner */}
      {profile.showFunCorner && activeCategory === 'all' && !query && data.fun && (data.fun.data.memes.length > 0 || data.fun.data.xkcd) && (
        <section id="section-fun" className="hub-section">
          <div className="section-header">
            <h2 className="section-title">زنگ تفریح</h2>
          </div>

          <div className="fun-grid">
            {data.fun.data.memes.map((m) => (
              <article key={m.id} className="meme-card">
                <div className="meme-media meme-media-contain">
                  <SafeImage url={m.image_url} alt={m.title} source={m.source} className="safe-img-contain" />
                </div>
                <div style={{ padding: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <div className="ltr" style={{ fontSize: '0.86rem', fontWeight: 600 }}>
                    {m.title}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', display: 'flex', justifyContent: 'space-between' }}>
                    <span>{m.subreddit ? `r/${m.subreddit}` : m.source}</span>
                    {m.post_url && (
                      <a href={m.post_url} target="_blank" rel="noreferrer" className="expand-btn">
                        منبع
                      </a>
                    )}
                  </div>
                </div>
              </article>
            ))}
            {data.fun.data.xkcd && (
              <article className="meme-card">
                <div className="meme-media meme-media-contain">
                  <SafeImage url={data.fun.data.xkcd.image_url} alt={data.fun.data.xkcd.title} source="xkcd" className="safe-img-contain" />
                </div>
                <div style={{ padding: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <div className="ltr" style={{ fontSize: '0.86rem', fontWeight: 600 }}>
                    XKCD #{data.fun.data.xkcd.num} · {data.fun.data.xkcd.title}
                  </div>
                  {(data.fun.data.xkcd.alt_fa || data.fun.data.xkcd.alt) && (
                    <p dir="auto" style={{ margin: 0, fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                      {data.fun.data.xkcd.alt_fa || data.fun.data.xkcd.alt}
                    </p>
                  )}
                </div>
              </article>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
