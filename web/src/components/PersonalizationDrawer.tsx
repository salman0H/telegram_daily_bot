import { useState } from 'react';
import { Download, RotateCcw, Upload, X } from 'lucide-react';
import {
  AVAILABLE_INTERESTS,
  DEFAULT_PROFILE,
  HeroFocus,
  UserProfile,
} from '../services/profileService';

interface Props {
  open: boolean;
  profile: UserProfile;
  onChange: (next: UserProfile) => void;
  onClose: () => void;
}

const TOGGLEABLE_SECTIONS: Array<{ id: string; label: string }> = [
  { id: 'news', label: 'اخبار BBC' },
  { id: 'hacker_news', label: 'Hacker News' },
  { id: 'sports', label: 'نتایج ورزشی' },
  { id: 'music', label: 'موسیقی و انتشارهای تازه' },
  { id: 'learning', label: 'یادگیری و واژگان انگلیسی' },
  { id: 'nasa', label: 'تصویر نجومی ناسا (APOD)' },
  { id: 'poetry', label: 'فال حافظ روزانه' },
];

export function PersonalizationDrawer({ open, profile, onChange, onClose }: Props) {
  const [kwInput, setKwInput] = useState('');
  const [importError, setImportError] = useState('');

  if (!open) return null;

  const toggleInterest = (topic: string) => {
    const exists = profile.interests.includes(topic);
    const interests = exists
      ? profile.interests.filter((t) => t !== topic)
      : [...profile.interests, topic];
    onChange({ ...profile, interests });
  };

  const addKeyword = () => {
    const clean = kwInput.trim();
    if (!clean || profile.keywords.includes(clean)) {
      setKwInput('');
      return;
    }
    onChange({ ...profile, keywords: [...profile.keywords, clean].slice(0, 20) });
    setKwInput('');
  };

  const removeKeyword = (kw: string) => {
    onChange({ ...profile, keywords: profile.keywords.filter((k) => k !== kw) });
  };

  const toggleSection = (id: string) => {
    const hidden = profile.hiddenSections.includes(id)
      ? profile.hiddenSections.filter((s) => s !== id)
      : [...profile.hiddenSections, id];
    onChange({ ...profile, hiddenSections: hidden });
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(profile, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'morning-profile.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (file: File | null) => {
    if (!file) return;
    setImportError('');
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (!parsed || typeof parsed !== 'object') throw new Error();
        onChange({
          name: typeof parsed.name === 'string' ? parsed.name.slice(0, 60) : '',
          interests: Array.isArray(parsed.interests) ? parsed.interests.filter((x: unknown) => typeof x === 'string') : DEFAULT_PROFILE.interests,
          keywords: Array.isArray(parsed.keywords) ? parsed.keywords.filter((x: unknown) => typeof x === 'string') : DEFAULT_PROFILE.keywords,
          heroFocus: ['auto', 'news', 'hacker_news', 'nasa'].includes(parsed.heroFocus) ? parsed.heroFocus : 'auto',
          hiddenSections: Array.isArray(parsed.hiddenSections) ? parsed.hiddenSections.filter((x: unknown) => typeof x === 'string') : [],
          showFunCorner: typeof parsed.showFunCorner === 'boolean' ? parsed.showFunCorner : true,
        });
      } catch {
        setImportError('فایل JSON پروفایل معتبر نیست.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="شخصی‌سازی پروفایل">
      <aside className="drawer" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800 }}>شخصی‌سازی داشبورد</h2>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="بستن">
            <X size={16} />
          </button>
        </div>

        <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
          پروفایل شما فقط در مرورگر خودتان (`localStorage`) ذخیره می‌شود و برای مرتب‌سازی Hero و اخبار به کار می‌رود.
        </p>

        <div>
          <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.35rem' }}>
            نام نمایشی (اختیاری)
          </label>
          <input
            type="text"
            className="search-input"
            style={{ width: '100%' }}
            placeholder="مثلاً سلمان"
            value={profile.name}
            onChange={(e) => onChange({ ...profile, name: e.target.value })}
          />
        </div>

        <div>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.45rem' }}>اولویت بخش Hero</div>
          <div className="chip-list">
            {(
              [
                ['auto', 'خودکار بر اساس علایق'],
                ['news', 'اخبار BBC'],
                ['hacker_news', 'Hacker News'],
                ['nasa', 'نجوم ناسا'],
              ] as Array<[HeroFocus, string]>
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={`chip ${profile.heroFocus === val ? 'active' : ''}`}
                onClick={() => onChange({ ...profile, heroFocus: val })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.45rem' }}>علاقه‌مندی‌ها</div>
          <div className="chip-list">
            {AVAILABLE_INTERESTS.map((topic) => (
              <button
                key={topic}
                type="button"
                className={`chip ${profile.interests.includes(topic) ? 'active' : ''}`}
                onClick={() => toggleInterest(topic)}
              >
                {topic}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.45rem' }}>کلیدواژه‌های شخصی</div>
          <div style={{ display: 'flex', gap: '0.45rem', marginBottom: '0.55rem' }}>
            <input
              type="text"
              className="search-input"
              style={{ flex: 1, minWidth: 0 }}
              placeholder="مثلاً AI، TypeScript، NBA..."
              value={kwInput}
              onChange={(e) => setKwInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addKeyword();
                }
              }}
            />
            <button type="button" className="btn-solid" onClick={addKeyword}>
              افزودن
            </button>
          </div>
          <div className="chip-list">
            {profile.keywords.map((kw) => (
              <button key={kw} type="button" className="chip active" onClick={() => removeKeyword(kw)} title="کلیک برای حذف">
                {kw} ×
              </button>
            ))}
          </div>
        </div>

        <div>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.45rem' }}>بخش‌های قابل نمایش</div>
          <div style={{ display: 'grid', gap: '0.4rem', fontSize: '0.84rem' }}>
            {TOGGLEABLE_SECTIONS.map((sec) => (
              <label key={sec.id} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={!profile.hiddenSections.includes(sec.id)}
                  onChange={() => toggleSection(sec.id)}
                />
                <span>{sec.label}</span>
              </label>
            ))}
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={profile.showFunCorner}
                onChange={(e) => onChange({ ...profile, showFunCorner: e.target.checked })}
              />
              <span>نمایش گوشهٔ «زنگ تفریح» در انتهای صفحه</span>
            </label>
          </div>
        </div>

        <div style={{ borderTop: '1px solid var(--rule)', paddingTop: '1rem', display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <button type="button" className="btn-ghost" onClick={handleExport}>
            <Download size={14} /> خروجی JSON
          </button>
          <label className="btn-ghost" style={{ cursor: 'pointer' }}>
            <Upload size={14} /> ورود JSON
            <input
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={(e) => handleImport(e.target.files?.[0] ?? null)}
            />
          </label>
          <button type="button" className="btn-ghost" onClick={() => onChange(DEFAULT_PROFILE)}>
            <RotateCcw size={14} /> بازنشانی
          </button>
        </div>
        {importError && <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--status-err)' }}>{importError}</p>}
      </aside>
    </div>
  );
}
