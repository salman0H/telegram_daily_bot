import { useEffect, useState } from 'react';
import {
  BookOpen,
  Clapperboard,
  Gamepad2,
  Music,
  Newspaper,
  PlayCircle,
  Radio,
  Telescope,
} from 'lucide-react';

export type FallbackKind = 'news' | 'youtube' | 'music' | 'games' | 'movies' | 'books' | 'telegram' | 'space';

interface SafeImageProps {
  url?: string;
  fallbackUrl?: string;
  alt: string;
  source?: string;
  kind?: FallbackKind;
  className?: string;
  placeholderLabel?: string;
  loading?: 'lazy' | 'eager';
  fetchPriority?: 'high' | 'low' | 'auto';
  maxWidth?: number;
}

function optimizeImageUrl(rawUrl?: string, maxWidth?: number): string | undefined {
  if (!rawUrl || !maxWidth) return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    // Apple / iTunes artwork CDN supports dynamic square/portrait resizing + JPG conversion
    if (parsed.hostname.endsWith('mzstatic.com')) {
      const sized = parsed.pathname.replace(
        /\/(\d+)x(\d+)([a-z]{2})\.(png|jpe?g|webp)$/i,
        (_match, wStr: string, hStr: string, mode: string) => {
          const w = Number(wStr);
          const h = Number(hStr);
          if (!Number.isFinite(w) || !Number.isFinite(h) || w <= maxWidth) {
            return _match;
          }
          const nextW = Math.round(maxWidth);
          const nextH = Math.max(1, Math.round((h / w) * nextW));
          return `/${nextW}x${nextH}${mode}.jpg`;
        },
      );
      if (sized !== parsed.pathname) {
        parsed.pathname = sized;
        return parsed.toString();
      }
    }
  } catch {
    return rawUrl;
  }
  return rawUrl;
}

function inferKind(source?: string, kind?: FallbackKind): FallbackKind {
  if (kind) return kind;
  const s = (source || '').toLowerCase();
  if (s.includes('youtube') || s.startsWith('@')) return 'youtube';
  if (s.includes('spotify') || s.includes('itunes') || s.includes('music')) return 'music';
  if (s.includes('epic') || s.includes('game') || s.includes('steam')) return 'games';
  if (s.includes('movie') || s.includes('tmdb') || s.includes('tvmaze') || s.includes('series')) return 'movies';
  if (s.includes('library') || s.includes('book')) return 'books';
  if (s.includes('telegram') || s.includes('تلگرام')) return 'telegram';
  if (s.includes('nasa') || s.includes('apod')) return 'space';
  return 'news';
}

const KIND_META: Record<FallbackKind, { label: string; icon: typeof Newspaper }> = {
  news: { label: 'خبرگزیده', icon: Newspaper },
  youtube: { label: 'ویدیو', icon: PlayCircle },
  music: { label: 'موسیقی', icon: Music },
  games: { label: 'بازی', icon: Gamepad2 },
  movies: { label: 'سینما و سریال', icon: Clapperboard },
  books: { label: 'کتابخانه', icon: BookOpen },
  telegram: { label: 'تلگرام', icon: Radio },
  space: { label: 'نجوم', icon: Telescope },
};

export function SafeImage({
  url,
  fallbackUrl,
  alt,
  source,
  kind,
  className = 'safe-img',
  placeholderLabel,
  loading = 'lazy',
  fetchPriority,
  maxWidth,
}: SafeImageProps) {
  const optimizedUrl = optimizeImageUrl(url, maxWidth);
  const hasOptimized = Boolean(optimizedUrl && optimizedUrl !== url);
  const [stage, setStage] = useState<'optimized' | 'primary' | 'fallback' | 'broken'>(
    hasOptimized ? 'optimized' : url ? 'primary' : 'broken',
  );

  useEffect(() => {
    setStage(hasOptimized ? 'optimized' : url ? 'primary' : 'broken');
  }, [url, hasOptimized]);

  const activeSrc =
    stage === 'optimized'
      ? optimizedUrl
      : stage === 'primary'
        ? url
        : stage === 'fallback'
          ? fallbackUrl
          : '';

  if (stage === 'broken' || !activeSrc) {
    const resolvedKind = inferKind(source, kind);
    const meta = KIND_META[resolvedKind];
    const Icon = meta.icon;
    return (
      <div className={`img-template img-template--${resolvedKind}`} role="img" aria-label={alt}>
        <svg className="img-template-pattern" viewBox="0 0 320 180" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <pattern id={`grid-${resolvedKind}`} width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="currentColor" strokeWidth="0.6" opacity="0.14" />
            </pattern>
          </defs>
          <rect width="320" height="180" fill={`url(#grid-${resolvedKind})`} />
          <circle cx="275" cy="35" r="78" fill="currentColor" opacity="0.08" />
          <circle cx="48" cy="155" r="56" fill="currentColor" opacity="0.06" />
        </svg>
        <div className="img-template-badge">
          <Icon size={24} strokeWidth={1.7} />
        </div>
        <span className="img-template-label">{placeholderLabel || source || meta.label}</span>
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      loading={loading}
      fetchPriority={fetchPriority}
      decoding="async"
      className={className}
      onError={() => {
        if (stage === 'optimized' && url) {
          setStage('primary');
        } else if ((stage === 'optimized' || stage === 'primary') && fallbackUrl && fallbackUrl !== url) {
          setStage('fallback');
        } else {
          setStage('broken');
        }
      }}
    />
  );
}
