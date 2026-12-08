import { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  ExternalLink,
  Feather,
  Gamepad2,
  Globe,
  Music,
  PlayCircle,
  Star,
  Tv,
} from 'lucide-react';
import { GamesEnvelope, MediaHubEnvelope, MusicEnvelope, YoutubeEnvelope } from '../../schemas/dataSchemas';
import { BookmarkItem } from '../../services/bookmarksService';
import { SafeImage } from '../SafeImage';

interface MediaRoomProps {
  youtube: YoutubeEnvelope | null;
  music: MusicEnvelope | null;
  games: GamesEnvelope | null;
  mediaHub: MediaHubEnvelope | null;
  loading: boolean;
  bookmarks: BookmarkItem[];
  onToggleBookmark: (item: Omit<BookmarkItem, 'savedAt'>) => void;
}

const YT_CATEGORY_LABELS: Record<string, string> = {
  all: 'همه',
  tech_ai: 'برنامه‌نویسی و AI',
  tech_reviews: 'تکنولوژی',
  podcasts_culture: 'پادکست و علم',
  sports: 'ورزش',
  cinema_gaming: 'سینما و بازی',
  books_learning: 'کتاب و زبان',
  music: 'موسیقی',
  general: 'عمومی',
};

export function MediaRoom({
  youtube,
  music,
  games,
  mediaHub,
  loading,
  bookmarks,
  onToggleBookmark,
}: MediaRoomProps) {
  const [ytCat, setYtCat] = useState('all');
  const [ytLangTab, setYtLangTab] = useState<'fa' | 'en'>('fa');
  const musicTrackRef = useRef<HTMLDivElement | null>(null);
  const isSaved = (id: string) => bookmarks.some((b) => b.id === id);

  const musicSlides = useMemo(() => {
    if (!music) return [];
    const list = [
      ...(music.data.featured ? [music.data.featured] : []),
      ...(music.data.new_releases || []),
      ...(music.data.chart || []),
    ];
    const seen = new Set<string>();
    return list.filter((t) => {
      if (seen.has(t.url)) return false;
      seen.add(t.url);
      return true;
    });
  }, [music]);

  const scrollMusic = (dir: number) => {
    musicTrackRef.current?.scrollBy({ left: dir * 280, behavior: 'smooth' });
  };

  const ytCategories = useMemo(() => {
    const cats = youtube?.data.categories || [];
    return ['all', ...cats];
  }, [youtube]);

  const { faVideos, enVideos } = useMemo(() => {
    const items = youtube?.data.items || [];
    const byCat = ytCat === 'all' ? items : items.filter((v) => v.category === ytCat);
    const fa: typeof items = [];
    const en: typeof items = [];
    for (const v of byCat) {
      const isFa = v.lang === 'fa' || /[\u0600-\u06FF]/.test(v.title);
      if (isFa) fa.push(v);
      else en.push(v);
    }
    return { faVideos: fa, enVideos: en };
  }, [youtube, ytCat]);

  const activeVideos = ytLangTab === 'fa' ? faVideos : enVideos;
  const featuredMovie = mediaHub?.data.movies?.[0] || null;
  const otherMovies = mediaHub?.data.movies || [];

  if (loading && !youtube && !games && !mediaHub) {
    return <div className="room-loading">در حال بارگذاری ویدیوهای یوتیوب، بازی‌ها و کتابخانهٔ رسانه...</div>;
  }

  return (
    <div className="room-stack">
      {/* YouTube Full Videos — Separated Persian vs International */}
      <section className="room-section">
        <div className="room-section-head">
          <div className="room-head-stack">
            <span className="kicker-tag">YOUTUBE RADAR · فقط ویدیوهای کامل (بدون Shorts)</span>
            <h2 className="room-heading">
              <PlayCircle size={20} /> ویدیوهای تازهٔ کانال‌های شما
            </h2>
          </div>

          <div className="segmented-toggle" role="tablist" aria-label="تفکیک زبان ویدیوها">
            <button
              type="button"
              role="tab"
              aria-selected={ytLangTab === 'fa'}
              className={`seg-btn ${ytLangTab === 'fa' ? 'active' : ''}`}
              onClick={() => setYtLangTab('fa')}
            >
              ویدیوهای فارسی ({faVideos.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={ytLangTab === 'en'}
              className={`seg-btn ${ytLangTab === 'en' ? 'active' : ''}`}
              onClick={() => setYtLangTab('en')}
            >
              <Globe size={13} /> ویدیوهای خارجی ({enVideos.length})
            </button>
          </div>
        </div>

        {ytCategories.length > 1 && (
          <div className="chip-list" style={{ marginBottom: '1.15rem' }}>
            {ytCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`chip ${ytCat === cat ? 'active' : ''}`}
                onClick={() => setYtCat(cat)}
              >
                {YT_CATEGORY_LABELS[cat] || cat}
              </button>
            ))}
          </div>
        )}

        {activeVideos.length > 0 ? (
          <div className="media-grid-3">
            {activeVideos.map((video) => {
              const id = `yt:${video.id}`;
              return (
                <article key={id} className="video-card">
                  <a href={video.url} target="_blank" rel="noreferrer" className="video-thumb-wrap">
                    <SafeImage url={video.thumbnail_url} alt={video.title} className="video-thumb" />
                    {video.is_new_today && <span className="video-new-badge">جدید امروز</span>}
                  </a>
                  <div className="video-body">
                    <div className="intel-card-top">
                      <span className="source-pill ltr">{video.channel_handle || video.channel_name}</span>
                      <button
                        type="button"
                        className={`bookmark-btn ${isSaved(id) ? 'saved' : ''}`}
                        aria-label="ذخیره ویدیو"
                        onClick={() =>
                          onToggleBookmark({
                            id,
                            title: video.title,
                            url: video.url,
                            source: video.channel_name || 'YouTube',
                            kind: 'video',
                          })
                        }
                      >
                        <Bookmark size={14} fill={isSaved(id) ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                    <h3 className="intel-card-title" dir="auto">
                      <a href={video.url} target="_blank" rel="noreferrer">
                        {video.title}
                      </a>
                    </h3>
                    {video.description && (
                      <p className="intel-card-desc" dir="auto">
                        {video.description}
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="empty-state">
            ویدیوی کاملی در بخش {ytLangTab === 'fa' ? 'فارسی' : 'خارجی'} برای این دسته ثبت نشده است.
          </div>
        )}
      </section>

      {/* Fresh Music Releases — Interactive Horizontal Slider */}
      {musicSlides.length > 0 && (
        <section className="room-section">
          <div className="room-section-head">
            <div className="room-head-stack">
              <span className="kicker-tag">MUSIC RELEASES · SPOTIFY & ITUNES</span>
              <h2 className="room-heading">
                <Music size={20} /> موسیقی‌ها و انتشارهای تازه
              </h2>
            </div>
            <div className="slider-controls">
              <button type="button" className="bookmark-btn" aria-label="قبلی" onClick={() => scrollMusic(1)}>
                <ChevronRight size={15} />
              </button>
              <button type="button" className="bookmark-btn" aria-label="بعدی" onClick={() => scrollMusic(-1)}>
                <ChevronLeft size={15} />
              </button>
            </div>
          </div>
          <div className="music-slider-track" ref={musicTrackRef}>
            {musicSlides.map((track) => (
              <a
                key={track.url}
                href={track.url}
                target="_blank"
                rel="noreferrer"
                className="music-slide-card"
              >
                <div className="music-slide-art">
                  <SafeImage
                    url={track.image?.url}
                    fallbackUrl={track.image?.fallback_url}
                    alt={track.title}
                    source={track.source || 'Music'}
                    maxWidth={280}
                  />
                </div>
                <div className="music-slide-title" dir="auto">
                  {track.title}
                </div>
                <div className="music-slide-artist" dir="auto">
                  {track.artist}
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Cinema-Style Movies, Series & Books Showcase */}
      {mediaHub && (
        <section className="room-section">
          <div className="room-section-head">
            <div className="room-head-stack">
              <span className="kicker-tag">CINEMA & LIBRARY · پوسترهای بزرگ و خوانا</span>
              <h2 className="room-heading">
                <Clapperboard size={20} /> فیلم‌ها، سریال‌ها و کتاب‌های ترند
              </h2>
            </div>
          </div>

          {/* Featured Cinema Hero Banner */}
          {featuredMovie && (
            <div className="cinema-hero">
              {featuredMovie.poster_url && (
                <div className="cinema-hero-poster">
                  <SafeImage url={featuredMovie.poster_url} alt={featuredMovie.title} />
                </div>
              )}
              <div className="cinema-hero-info">
                <div className="bento-hero-tags">
                  <span className="match-badge">فیلم برتر هفته</span>
                  {featuredMovie.release_date && (
                    <span className="source-pill mono">{featuredMovie.release_date}</span>
                  )}
                  {featuredMovie.rating > 0 && (
                    <span className="star-pill mono">
                      <Star size={12} fill="currentColor" /> {featuredMovie.rating}
                    </span>
                  )}
                </div>
                <h3 className="cinema-hero-title" dir="auto">
                  {featuredMovie.title}
                </h3>
                {featuredMovie.overview && (
                  <p className="cinema-hero-desc" dir="auto">
                    {featuredMovie.overview}
                  </p>
                )}
                <a href={featuredMovie.url} target="_blank" rel="noreferrer" className="btn-solid">
                  مشاهدهٔ جزئیات فیلم <ExternalLink size={13} />
                </a>
              </div>
            </div>
          )}

          {/* Movies Poster Grid */}
          {otherMovies.length > 0 && (
            <div className="poster-group">
              <h3 className="sub-kicker">
                <Clapperboard size={15} /> فیلم‌های ترند
              </h3>
              <div className="poster-grid">
                {otherMovies.map((m) => (
                  <a key={m.url} href={m.url} target="_blank" rel="noreferrer" className="poster-card">
                    <div className="poster-media">
                      <SafeImage url={m.poster_url} alt={m.title} source={m.source || 'Movies'} />
                      {m.rating > 0 && (
                        <span className="poster-rating mono">
                          ★ {m.rating}
                        </span>
                      )}
                    </div>
                    <div className="poster-meta">
                      <div className="poster-title" dir="auto">
                        {m.title}
                      </div>
                      <div className="poster-sub mono">{m.release_date || m.source}</div>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Series Poster Grid */}
          {mediaHub.data.series.length > 0 && (
            <div className="poster-group">
              <h3 className="sub-kicker">
                <Tv size={15} /> سریال‌های تازه
              </h3>
              <div className="poster-grid">
                {mediaHub.data.series.map((s) => (
                  <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="poster-card">
                    <div className="poster-media">
                      <SafeImage url={s.poster_url} alt={s.title} source={s.source || 'Series'} />
                      {s.rating > 0 && <span className="poster-rating mono">★ {s.rating}</span>}
                    </div>
                    <div className="poster-meta">
                      <div className="poster-title" dir="auto">
                        {s.title}
                      </div>
                      <div className="poster-sub mono">{s.release_date || s.source}</div>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Books Poster Grid */}
          {mediaHub.data.books.length > 0 && (
            <div className="poster-group">
              <h3 className="sub-kicker">
                <BookOpen size={15} /> کتاب‌های روز (Open Library)
              </h3>
              <div className="poster-grid">
                {mediaHub.data.books.map((book) => (
                  <a key={book.url} href={book.url} target="_blank" rel="noreferrer" className="poster-card">
                    <div className="poster-media">
                      <SafeImage url={book.cover_url} alt={book.title} source="Open Library" />
                      {book.year && <span className="poster-rating mono">{book.year}</span>}
                    </div>
                    <div className="poster-meta">
                      <div className="poster-title" dir="auto">
                        {book.title}
                      </div>
                      <div className="poster-sub" dir="auto">
                        {book.author}
                      </div>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Free Games & Giveaways */}
      {games && (games.data.epic_free.length > 0 || games.data.giveaways.length > 0) && (
        <section className="room-section">
          <div className="room-section-head">
            <div className="room-head-stack">
              <span className="kicker-tag">GAMING · EPIC GAMES & GIVEAWAYS</span>
              <h2 className="room-heading">
                <Gamepad2 size={20} /> بازی‌های رایگان و پیشنهادهای گیمینگ
              </h2>
            </div>
          </div>
          <div className="media-grid-3">
            {[...games.data.epic_free, ...games.data.giveaways].slice(0, 9).map((game, idx) => (
              <article key={`${game.url}-${idx}`} className="video-card">
                <a href={game.url} target="_blank" rel="noreferrer" className="video-thumb-wrap">
                  <SafeImage url={game.image_url} alt={game.title} source={game.platform} kind="games" className="video-thumb" />
                  <span className="video-new-badge">
                    {game.status === 'upcoming' ? 'به‌زودی رایگان' : game.worth || 'رایگان'}
                  </span>
                </a>
                <div className="video-body">
                  <span className="source-pill ltr">{game.platform}</span>
                  <h3 className="intel-card-title" dir="auto" style={{ marginTop: '0.35rem' }}>
                    <a href={game.url} target="_blank" rel="noreferrer">
                      {game.title}
                    </a>
                  </h3>
                  {game.description && (
                    <p className="intel-card-desc" dir="auto">
                      {game.description}
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Diverse Persian Poet of the Day — Literary Diwan Card */}
      {mediaHub?.data.daily_poem && (() => {
        const rawLines = mediaHub.data.daily_poem.lines;
        // If Ganjoor includes a short 1-word subtitle as line 0 (making line count odd), separate it cleanly
        const hasSubtitle = rawLines.length % 2 === 1 && rawLines[0].length < 24;
        const subtitle = hasSubtitle ? rawLines[0] : '';
        const verseLines = hasSubtitle ? rawLines.slice(1) : rawLines;
        const couplets: Array<[string, string]> = [];
        for (let i = 0; i < verseLines.length; i += 2) {
          couplets.push([verseLines[i] || '', verseLines[i + 1] || '']);
        }
        return (
          <section className="room-section">
            <div className="poem-manuscript">
              <div className="poem-manuscript-head">
                <span className="kicker-tag">
                  <Feather size={12} style={{ verticalAlign: 'middle' }} /> شعر روز · {mediaHub.data.daily_poem.poet}
                </span>
                <a
                  href={mediaHub.data.daily_poem.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="source-pill"
                >
                  گنجور <ExternalLink size={11} style={{ verticalAlign: 'middle' }} />
                </a>
              </div>

              <div className="poem-manuscript-title-block">
                <h3 className="poem-manuscript-title">{mediaHub.data.daily_poem.title}</h3>
                {subtitle && <span className="poem-manuscript-sub">« {subtitle} »</span>}
                <div className="poem-ornament" aria-hidden="true">─── ✦ ───</div>
              </div>

              <div className="poem-couplets-list">
                {couplets.map(([first, second], idx) => (
                  <div key={idx} className="poem-couplet-row">
                    <span className="poem-hemistich">{first}</span>
                    {second && <span className="poem-dot" aria-hidden="true">❖</span>}
                    {second && <span className="poem-hemistich">{second}</span>}
                  </div>
                ))}
              </div>
            </div>
          </section>
        );
      })()}
    </div>
  );
}
