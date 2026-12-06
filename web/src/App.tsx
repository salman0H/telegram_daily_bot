import { useEffect, useMemo, useRef, useState } from 'react';
import { ConfigProvider, Tooltip } from 'antd';
import { Moon, Send, SlidersHorizontal, Sun } from 'lucide-react';
import { BotPromoBand } from './components/BotPromoBand';
import { ContentHub } from './components/ContentHub';
import { EasterEggModal } from './components/EasterEggModal';
import { PersonalizationDrawer } from './components/PersonalizationDrawer';
import { TopChannelBanner } from './components/TopChannelBanner';
import { DashboardGrid } from './components/widgets/DashboardGrid';
import { loadSiteData, SiteDataBundle } from './services/dataService';
import { loadProfile, saveProfile, UserProfile } from './services/profileService';
import { formatLiveClock, formatUpdateMeta } from './services/timeService';
import { buildAntdTheme } from './styles/antdTheme';

const BASE_CATEGORIES: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'همه' },
  { id: 'news', label: 'اخبار' },
  { id: 'hacker_news', label: 'Hacker News' },
  { id: 'sports', label: 'ورزش' },
  { id: 'music', label: 'موسیقی' },
  { id: 'learning', label: 'یادگیری و واژگان' },
  { id: 'nasa', label: 'ناسا' },
  { id: 'poetry', label: 'حافظ' },
];

export function App() {
  const [data, setData] = useState<SiteDataBundle | null>(null);
  const [error, setError] = useState('');
  const [profile, setProfile] = useState<UserProfile>(() => loadProfile());
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [eggOpen, setEggOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [now, setNow] = useState<Date>(() => new Date());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const attr = document.documentElement.getAttribute('data-theme');
    return attr === 'dark' ? 'dark' : 'light';
  });

  const clickCounter = useRef<{ count: number; last: number }>({ count: 0, last: 0 });

  useEffect(() => {
    loadSiteData()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'خطا در بارگذاری داده‌ها'));
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemChange = (e: MediaQueryListEvent) => {
      if (!localStorage.getItem('morning_theme')) {
        const next = e.matches ? 'dark' : 'light';
        setTheme(next);
        document.documentElement.setAttribute('data-theme', next);
      }
    };
    mq.addEventListener('change', onSystemChange);
    return () => mq.removeEventListener('change', onSystemChange);
  }, []);

  // Easter Egg #1: Press 'M' key anywhere (outside inputs) to pop a random meme/XKCD
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (e.key.toLowerCase() === 'm' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        setEggOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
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

  const handleBrandClick = () => {
    const now = Date.now();
    if (now - clickCounter.current.last > 900) {
      clickCounter.current = { count: 1, last: now };
    } else {
      clickCounter.current = { count: clickCounter.current.count + 1, last: now };
      if (clickCounter.current.count >= 3) {
        clickCounter.current = { count: 0, last: 0 };
        setEggOpen(true);
      }
    }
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

  // Easter Egg #2: Random subtle margin note (Useless Fact or Joke)
  const marginNote = useMemo(() => {
    if (!data?.fun) return null;
    const notes: Array<{ label: string; text: string; ltr?: boolean }> = [];
    if (data.fun.data.fact) {
      notes.push({
        label: 'فکت روز',
        text: data.fun.data.fact.text_fa || data.fun.data.fact.text,
        ltr: !data.fun.data.fact.text_fa,
      });
    }
    for (const j of data.fun.data.jokes) {
      notes.push({ label: 'لبخند کدنویس', text: j.text, ltr: true });
    }
    if (notes.length === 0) return null;
    return notes[Math.floor(Math.random() * notes.length)];
  }, [data?.fun]);

  const channelUrl = data?.manifest.bot_promo?.channel_url || 'https://t.me/sentencedIntoMusic';

  const antdThemeConfig = useMemo(() => buildAntdTheme(theme), [theme]);

  return (
    <ConfigProvider direction="rtl" theme={antdThemeConfig}>
      <TopChannelBanner promo={data?.manifest.bot_promo} />
      <header className="masthead">
        <div className="masthead-inner">
          <div className="brand-group">
            <Tooltip title="۳ بار کلیک یا کلید M برای زنگ تفریح">
              <button
                type="button"
                className="brand-mark"
                onClick={handleBrandClick}
              >
                <img src="./favicon.svg" alt="" width={26} height={26} style={{ borderRadius: 6 }} />
                <span>بریف صبحگاهی</span>
              </button>
            </Tooltip>
            <Tooltip title={`ساعت زندهٔ سایت (${siteTz}) · ${liveClock.gregorianDate}`}>
              <span className="masthead-date">
                <strong>{liveClock.weekday}، {liveClock.jalaliDate}</strong>
                <span>·</span>
                <span>{liveClock.clock}</span>
              </span>
            </Tooltip>
            {data && updateMeta && (
              <Tooltip
                title={
                  isStale
                    ? `آخرین به‌روزرسانی اخبار و داده‌ها: ${data.manifest.local_stamp} (قدیمی‌تر از ۳۶ ساعت)`
                    : `آخرین به‌روزرسانی اخبار و داده‌ها: ${data.manifest.local_stamp}`
                }
              >
                <span className="masthead-date" style={{ fontSize: '0.76rem' }}>
                  <span className={`status-dot ${isStale ? 'stale' : 'fresh'}`} />
                  <span>
                    به‌روزرسانی اخبار: {updateMeta.timeText} ({updateMeta.relativeText})
                  </span>
                </span>
              </Tooltip>
            )}
          </div>

          <div className="masthead-actions">
            <button type="button" className="btn-ghost" onClick={() => setDrawerOpen(true)}>
              <SlidersHorizontal size={14} /> شخصی‌سازی
            </button>
            <a href={channelUrl} target="_blank" rel="noreferrer" className="btn-ghost">
              <Send size={13} /> تلگرام
            </a>
            <button type="button" className="btn-icon" onClick={toggleTheme} aria-label="تغییر تم">
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
          </div>
        </div>
      </header>

      <main className="page-shell">
        {marginNote && (
          <div className="margin-note">
            <span className="margin-note-label">{marginNote.label}</span>
            <span className={`margin-note-text ${marginNote.ltr ? 'ltr' : ''}`}>{marginNote.text}</span>
          </div>
        )}

        {error && (
          <div className="empty-state" style={{ marginTop: '2rem' }}>
            <span className="kicker-tag">خطای بارگذاری داده</span>
            <p style={{ margin: 0 }}>{error}</p>
          </div>
        )}

        {!data && !error && (
          <div style={{ padding: '4rem 0', textAlign: 'center', color: 'var(--ink-muted)' }}>
            در حال بارگذاری و اعتبارسنجی نسخهٔ امروز...
          </div>
        )}

        {data && (
          <>
            <DashboardGrid data={data} profile={profile} />

            {/* Category & Keyword Filter Bar */}
            <nav className="filter-bar" aria-label="فیلتر موضوعی و کلیدواژه">
              <div className="filter-row">
                <div className="chip-list">
                  {BASE_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      className={`chip ${activeCategory === cat.id ? 'active' : ''}`}
                      onClick={() => setActiveCategory(cat.id)}
                    >
                      {cat.label}
                    </button>
                  ))}
                  {profile.keywords.slice(0, 5).map((kw) => (
                    <button
                      key={kw}
                      type="button"
                      className={`chip ${searchQuery === kw ? 'active' : ''}`}
                      onClick={() => setSearchQuery((prev) => (prev === kw ? '' : kw))}
                    >
                      <span className="ltr">#{kw}</span>
                    </button>
                  ))}
                </div>

                <input
                  type="search"
                  className="search-input"
                  placeholder="جستجو در تیترها و کلیدواژه‌ها..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </nav>

            <ContentHub
              data={data}
              profile={profile}
              activeCategory={activeCategory}
              searchQuery={searchQuery}
              onResetFilters={() => {
                setActiveCategory('all');
                setSearchQuery('');
              }}
            />

            <BotPromoBand promo={data.manifest.bot_promo} />

            <footer className="site-footer">
              <span>
                نسخهٔ استاتیک بدون سرور · اعتبارسنجی‌شده با Schema v{data.manifest.schema_version} · کد نسخه:{' '}
                <span className="mono">{data.manifest.build_id}</span>
              </span>
              <span>کلید M برای ایسترگ زنگ تفریح</span>
            </footer>
          </>
        )}
      </main>

      <PersonalizationDrawer
        open={drawerOpen}
        profile={profile}
        onChange={handleProfileChange}
        onClose={() => setDrawerOpen(false)}
      />

      <EasterEggModal open={eggOpen} fun={data?.fun ?? null} onClose={() => setEggOpen(false)} />
    </ConfigProvider>
  );
}

export default App;
