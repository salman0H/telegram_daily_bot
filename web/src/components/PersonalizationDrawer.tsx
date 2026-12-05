import { useState } from 'react';
import { Button, Divider, Drawer, Input, Segmented, Space, Switch, Tag, Typography } from 'antd';
import { Download, RotateCcw, Upload } from 'lucide-react';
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

  const toggleSection = (id: string, visible: boolean) => {
    const hidden = visible
      ? profile.hiddenSections.filter((s) => s !== id)
      : Array.from(new Set([...profile.hiddenSections, id]));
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
    <Drawer
      title="شخصی‌سازی داشبورد"
      placement="left"
      width={400}
      open={open}
      onClose={onClose}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <Typography.Text type="secondary" style={{ fontSize: '0.8rem' }}>
          تنظیمات فقط در مرورگر شما (<span className="mono">localStorage</span>) ذخیره می‌شوند و Hero و ترتیب خبرها را بلافاصله مطابق علایق شما می‌چینند.
        </Typography.Text>

        <div>
          <Typography.Text strong style={{ display: 'block', marginBottom: 6, fontSize: '0.82rem' }}>
            نام نمایشی (اختیاری)
          </Typography.Text>
          <Input
            placeholder="مثلاً سلمان"
            value={profile.name}
            onChange={(e) => onChange({ ...profile, name: e.target.value })}
          />
        </div>

        <div>
          <Typography.Text strong style={{ display: 'block', marginBottom: 6, fontSize: '0.82rem' }}>
            اولویت بخش Hero
          </Typography.Text>
          <Segmented
            block
            size="small"
            value={profile.heroFocus}
            onChange={(val) => onChange({ ...profile, heroFocus: val as HeroFocus })}
            options={[
              { label: 'خودکار', value: 'auto' },
              { label: 'اخبار', value: 'news' },
              { label: 'HN', value: 'hacker_news' },
              { label: 'ناسا', value: 'nasa' },
            ]}
          />
        </div>

        <div>
          <Typography.Text strong style={{ display: 'block', marginBottom: 8, fontSize: '0.82rem' }}>
            علاقه‌مندی‌ها
          </Typography.Text>
          <Space wrap size={[6, 6]}>
            {AVAILABLE_INTERESTS.map((topic) => {
              const active = profile.interests.includes(topic);
              return (
                <Tag.CheckableTag
                  key={topic}
                  checked={active}
                  onChange={() => toggleInterest(topic)}
                  style={{ border: '1px solid var(--rule)', padding: '2px 10px' }}
                >
                  {topic}
                </Tag.CheckableTag>
              );
            })}
          </Space>
        </div>

        <div>
          <Typography.Text strong style={{ display: 'block', marginBottom: 8, fontSize: '0.82rem' }}>
            کلیدواژه‌های شخصی (امتیاز بیشتر در Hero و فیلتر سریع)
          </Typography.Text>
          <Space.Compact style={{ width: '100%', marginBottom: 8 }}>
            <Input
              placeholder="مثلاً AI، TypeScript، NBA..."
              value={kwInput}
              onChange={(e) => setKwInput(e.target.value)}
              onPressEnter={addKeyword}
            />
            <Button type="primary" onClick={addKeyword}>
              افزودن
            </Button>
          </Space.Compact>
          <Space wrap size={[6, 6]}>
            {profile.keywords.map((kw) => (
              <Tag key={kw} closable onClose={() => removeKeyword(kw)}>
                <span className="ltr">#{kw}</span>
              </Tag>
            ))}
          </Space>
        </div>

        <Divider style={{ margin: '4px 0' }} />

        <div>
          <Typography.Text strong style={{ display: 'block', marginBottom: 8, fontSize: '0.82rem' }}>
            ماژول‌های فعال صفحه
          </Typography.Text>
          <div style={{ display: 'grid', gap: 10 }}>
            {TOGGLEABLE_SECTIONS.map((sec) => {
              const visible = !profile.hiddenSections.includes(sec.id);
              return (
                <div key={sec.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem' }}>
                  <span>{sec.label}</span>
                  <Switch size="small" checked={visible} onChange={(checked) => toggleSection(sec.id, checked)} />
                </div>
              );
            })}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem' }}>
              <span>گوشهٔ زنگ تفریح</span>
              <Switch
                size="small"
                checked={profile.showFunCorner}
                onChange={(checked) => onChange({ ...profile, showFunCorner: checked })}
              />
            </div>
          </div>
        </div>

        <Divider style={{ margin: '4px 0' }} />

        <Space wrap>
          <Button size="small" icon={<Download size={13} />} onClick={handleExport}>
            خروجی JSON
          </Button>
          <label>
            <Button size="small" icon={<Upload size={13} />} onClick={(e) => {
              const input = e.currentTarget.nextElementSibling as HTMLInputElement | null;
              input?.click();
            }}>
              ورود JSON
            </Button>
            <input
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={(e) => handleImport(e.target.files?.[0] ?? null)}
            />
          </label>
          <Button size="small" icon={<RotateCcw size={13} />} onClick={() => onChange(DEFAULT_PROFILE)}>
            بازنشانی
          </Button>
        </Space>
        {importError && <Typography.Text type="danger" style={{ fontSize: '0.78rem' }}>{importError}</Typography.Text>}
      </div>
    </Drawer>
  );
}
