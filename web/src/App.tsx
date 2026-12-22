import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { ConfigProvider } from 'antd';
import {
  ArrowUp,
  Bookmark,
  Code2,
  Film,
  GraduationCap,
  LayoutDashboard,
  Newspaper,
  Radio,
} from 'lucide-react';
import { MobileRadialMenu } from './components/MobileRadialMenu';
import { PwaInstallBanner } from './components/PwaInstallBanner';
import { ThemePicker } from './components/ThemePicker';
import { DashboardGrid } from './components/widgets/DashboardGrid';

const NewsRoom = lazy(() => import('./components/rooms/NewsRoom').then((m) => ({ default: m.NewsRoom })));
const DevCareerRoom = lazy(() =>
  import('./components/rooms/DevCareerRoom').then((m) => ({ default: m.DevCareerRoom })),
);
const LearningRoom = lazy(() =>
  import('./components/rooms/LearningRoom').then((m) => ({ default: m.LearningRoom })),
);
const MediaRoom = lazy(() => import('./components/rooms/MediaRoom').then((m) => ({ default: m.MediaRoom })));
const FeedsRoom = lazy(() => import('./components/rooms/FeedsRoom').then((m) => ({ default: m.FeedsRoom })));
const BookmarksDrawer = lazy(() =>
  import('./components/BookmarksDrawer').then((m) => ({ default: m.BookmarksDrawer })),
);
const PersonalizationDrawer = lazy(() =>
  import('./components/PersonalizationDrawer').then((m) => ({ default: m.PersonalizationDrawer })),
);
import {
  BookmarkItem,
  loadBookmarks,
  saveBookmarks,
  toggleBookmark,
} from './services/bookmarksService';
import { loadRoomSections, loadSiteData, RoomId, SiteDataBundle } from './services/dataService';
import { loadProfile, saveProfile, UserProfile } from './services/profileService';
import { formatLiveClock, formatUpdateMeta } from './services/timeService';
import { buildAntdTheme } from './styles/antdTheme';
import { applyPaletteToDocument, loadSavedPalette, PaletteId } from './styles/themes';

const ROOMS: Array<{ id: RoomId; label: string; short: string; icon: typeof LayoutDashboard }> = [
  { id: 'brief', label: 'داشبورد', short: 'داشبورد', icon: LayoutDashboard },
  { id: 'news', label: 'اخبار ایران و جهان', short: 'اخبار', icon: Newspaper },
  { id: 'dev', label: 'میز کد و شغل', short: 'کد و شغل', icon: Code2 },
  { id: 'learning', label: 'یادگیری و حافظ', short: 'یادگیری', icon: GraduationCap },
  { id: 'media', label: 'رسانه، یوتیوب و بازی', short: 'رسانه', icon: Film },
  { id: 'feeds', label: 'کانال‌های تلگرام', short: 'تلگرام', icon: Radio },
];

function parseRoomFromHash(): RoomId {
  const hash = window.location.hash.replace(/^#/, '').trim().toLowerCase();
  if (
    hash === 'brief' ||
    hash === 'news' ||
    hash === 'dev' ||
    hash === 'learning' ||
    hash === 'media' ||
    hash === 'feeds'
  ) {
    return hash;
  }
  return 'brief';
}

export function App() {
  const [activeRoom, setActiveRoom] = useState<RoomId>(() => parseRoomFromHash());
  const [data, setData] = useState<SiteDataBundle | null>(null);
  const [roomLoading, setRoomLoading] = useState(false);
  const [error, setError] = useState('');
  const [profile, setProfile] = useState<UserProfile>(() => loadProfile());
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(() => loadBookmarks());
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const [mobileThemeOpen, setMobileThemeOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [now, setNow] = useState<Date>(() => new Date());
  const [palette, setPalette] = useState<PaletteId>(() => loadSavedPalette());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const attr = document.documentElement.getAttribute('data-theme');
    return attr === 'dark' ? 'dark' : 'light';
  });

  useEffect(() => {
    applyPaletteToDocument(palette, theme);
  }, [palette, theme]);

  useEffect(() => {
    loadSiteData(parseRoomFromHash())
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'خطا در بارگذاری داده‌ها'));
  }, []);

  useEffect(() => {
    const onHashChange = () => setActiveRoom(parseRoomFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (!data) return;
    let cancelled = false;
    setRoomLoading(true);
    loadRoomSections(data.manifest, activeRoom, data)
      .then((updated) => {
        if (!cancelled) setData(updated);
      })
      .finally(() => {
        if (!cancelled) setRoomLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeRoom, data?.manifest.build_id]);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 260);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemChange = (e: MediaQueryListEvent) => {
      if (!localStorage.getItem('morning_theme')) {
        setTheme(e.matches ? 'dark' : 'light');
      }
    };
    mq.addEventListener('change', onSystemChange);
    return () => mq.removeEventListener('change', onSystemChange);
  }, []);

  const switchRoom = (room: RoomId) => {
    setActiveRoom(room);
    if (window.location.hash !== `#${room}`) {
      window.history.replaceState(null, '', `#${room}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try {
      localStorage.setItem('morning_theme', next);
    } catch {
      // Ignore storage errors
    }
  };

  const handleProfileChange = (next: UserProfile) => {
    setProfile(next);
    saveProfile(next);
  };

  const handleToggleBookmark = (item: Omit<BookmarkItem, 'savedAt'>) => {
    setBookmarks((prev) => toggleBookmark(prev, item));
  };

  const handleRemoveBookmark = (id: string) => {
    setBookmarks((prev) => {
      const next = prev.filter((b) => b.id !== id);
      saveBookmarks(next);
      return next;
    });
  };

  const handleClearBookmarks = () => {
    setBookmarks([]);
    saveBookmarks([]);
  };

  const siteTz = data?.manifest.timezone || 'Asia/Tehran';
  const liveClock = useMemo(() => formatLiveClock(now, siteTz), [now, siteTz]);
  const updateMeta = useMemo(
    () => (data?.manifest.generated_at ? formatUpdateMeta(data.manifest.generated_at, now, siteTz) : null),
    [data?.manifest.generated_at, now, siteTz],
  );

  const isStale = useMemo(() => {
    if (!data?.manifest.generated_at) return false;
    const ageMs = now.getTime() - new Date(data.manifest.generated_at).getTime();
    return ageMs > 36 * 60 * 60 * 1000;
  }, [data?.manifest.generated_at, now]);

  const channelUrl = data?.manifest.bot_promo?.channel_url || 'https://t.me/sentencedIntoMusic';
  const antdThemeConfig = useMemo(() => buildAntdTheme(theme, palette), [theme, palette]);

  return (
    <ConfigProvider direction="rtl" theme={antdThemeConfig}>
      <PwaInstallBanner />
      <main className="page-shell page-shell--docked">
        {error && (
          <div className="empty-state" style={{ marginTop: '2rem' }}>
            <span className="kicker-tag">خطای بارگذاری داده</span>
            <p style={{ margin: 0 }}>{error}</p>
          </div>
        )}

        {!data && !error && (
          <div className="room-loading">در حال بارگذاری و اعتبارسنجی نسخهٔ امروز...</div>
        )}

        {/* Room 1: Clean Full-Screen Bento Dashboard + Spotlight Slider */}
        {data && activeRoom === 'brief' && (
          <DashboardGrid
            data={data}
            profile={profile}
            liveClock={liveClock}
            updateRelative={updateMeta?.relativeText || 'لحظاتی پیش'}
            isStale={isStale}
            palette={palette}
            theme={theme}
            bookmarksCount={bookmarks.length}
            channelUrl={channelUrl}
            onPaletteChange={setPalette}
            onThemeToggle={toggleTheme}
            onOpenBookmarks={() => setBookmarksOpen(true)}
            onOpenSettings={() => setDrawerOpen(true)}
            onSwitchRoom={switchRoom}
          />
        )}

        <Suspense fallback={<div className="room-loading">در حال بارگذاری بخش...</div>}>
          {/* Room 2: Iranian & World News + Markets + Sports */}
          {data && activeRoom === 'news' && (
            <NewsRoom
              news={data.news}
              markets={data.markets}
              sports={data.sports}
              profile={profile}
              loading={roomLoading}
              bookmarks={bookmarks}
              onToggleBookmark={handleToggleBookmark}
            />
          )}

          {/* Room 3: Dev Desk & Career Radar */}
          {data && activeRoom === 'dev' && (
            <DevCareerRoom
              devDesk={data.dev_desk}
              jobs={data.jobs}
              hackerNews={data.hacker_news}
              loading={roomLoading}
              bookmarks={bookmarks}
              onToggleBookmark={handleToggleBookmark}
            />
          )}

          {/* Room 4: Dedicated Learning, Vocabulary & Hafez */}
          {data && activeRoom === 'learning' && (
            <LearningRoom
              learning={data.learning}
              vocabulary={data.vocabulary}
              poetry={data.poetry}
              loading={roomLoading}
            />
          )}

          {/* Room 5: Media, YouTube (Persian / Foreign), Music Slider, Cinema Posters & Games */}
          {data && activeRoom === 'media' && (
            <MediaRoom
              youtube={data.youtube}
              music={data.music}
              games={data.games}
              mediaHub={data.media_hub}
              loading={roomLoading}
              bookmarks={bookmarks}
              onToggleBookmark={handleToggleBookmark}
            />
          )}

          {/* Room 6: Filtered Telegram Channels */}
          {data && activeRoom === 'feeds' && (
            <FeedsRoom
              telegram={data.telegram}
              loading={roomLoading}
              bookmarks={bookmarks}
              onToggleBookmark={handleToggleBookmark}
            />
          )}
        </Suspense>
      </main>

      {drawerOpen && (
        <Suspense fallback={null}>
          <PersonalizationDrawer
            open={drawerOpen}
            profile={profile}
            onChange={handleProfileChange}
            onClose={() => setDrawerOpen(false)}
          />
        </Suspense>
      )}

      {bookmarksOpen && (
        <Suspense fallback={null}>
          <BookmarksDrawer
            open={bookmarksOpen}
            bookmarks={bookmarks}
            onRemove={handleRemoveBookmark}
            onClearAll={handleClearBookmarks}
            onClose={() => setBookmarksOpen(false)}
          />
        </Suspense>
      )}

      {/* Apple / iOS Liquid Glass Floating Bottom Dock */}
      <div className="ios-dock-wrap">
        <nav className="ios-glass-dock" aria-label="اتاق‌های داشبورد">
          <div className="ios-dock-tabs">
            {ROOMS.map((room) => {
              const Icon = room.icon;
              return (
                <button
                  key={room.id}
                  type="button"
                  className={`ios-dock-btn ${activeRoom === room.id ? 'active' : ''}`}
                  onClick={() => switchRoom(room.id)}
                >
                  <Icon size={16} />
                  <span className="room-tab-full">{room.label}</span>
                  <span className="room-tab-short">{room.short}</span>
                </button>
              );
            })}
          </div>
          {(activeRoom !== 'brief' || showScrollTop) && (
            <div className="ios-dock-utils ios-dock-utils--desktop">
              {activeRoom !== 'brief' && (
                <>
                  <ThemePicker
                    palette={palette}
                    mode={theme}
                    onPaletteChange={setPalette}
                    onModeToggle={toggleTheme}
                  />
                  <button type="button" className="btn-ghost" onClick={() => setBookmarksOpen(true)}>
                    <Bookmark size={14} /> {bookmarks.length}
                  </button>
                </>
              )}
              {showScrollTop && (
                <button
                  type="button"
                  className="btn-icon ios-dock-top-btn"
                  aria-label="بازگشت به بالای صفحه"
                  title="بازگشت به بالا"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                >
                  <ArrowUp size={15} />
                </button>
              )}
            </div>
          )}
        </nav>
      </div>

      {/* Mobile Quarter-Circle Radial Speed Dial (bottom-right above dock) */}
      <MobileRadialMenu
        bookmarksCount={bookmarks.length}
        onOpenTheme={() => setMobileThemeOpen(true)}
        onOpenBookmarks={() => setBookmarksOpen(true)}
        onScrollTop={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      />

      {/* macOS-style Glass Theme Modal triggered by MobileRadialMenu */}
      <ThemePicker
        palette={palette}
        mode={theme}
        onPaletteChange={setPalette}
        onModeToggle={toggleTheme}
        forceModalOpen={mobileThemeOpen}
        onForceModalClose={() => setMobileThemeOpen(false)}
        hideTrigger
      />
    </ConfigProvider>
  );
}

export default App;
