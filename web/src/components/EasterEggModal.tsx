import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Shuffle, X } from 'lucide-react';
import { FunEnvelope } from '../schemas/dataSchemas';
import { SafeImage } from './SafeImage';

interface Props {
  open: boolean;
  fun: FunEnvelope | null;
  onClose: () => void;
}

type FunCard =
  | { kind: 'meme'; title: string; imageUrl: string; source: string; link: string }
  | { kind: 'xkcd'; title: string; imageUrl: string; alt: string; altFa: string; link: string };

export function EasterEggModal({ open, fun, onClose }: Props) {
  const pool = useMemo<FunCard[]>(() => {
    if (!fun) return [];
    const items: FunCard[] = fun.data.memes.map((m) => ({
      kind: 'meme',
      title: m.title,
      imageUrl: m.image_url,
      source: m.subreddit ? `r/${m.subreddit}` : m.source,
      link: m.post_url || '',
    }));
    if (fun.data.xkcd) {
      items.push({
        kind: 'xkcd',
        title: `XKCD #${fun.data.xkcd.num} — ${fun.data.xkcd.title}`,
        imageUrl: fun.data.xkcd.image_url,
        alt: fun.data.xkcd.alt || '',
        altFa: fun.data.xkcd.alt_fa || '',
        link: fun.data.xkcd.source_url || '',
      });
    }
    return items;
  }, [fun]);

  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (open && pool.length > 0) {
      setIndex(Math.floor(Math.random() * pool.length));
    }
  }, [open, pool.length]);

  if (!open || pool.length === 0) return null;

  const current = pool[index % pool.length];

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="ایسترگ زنگ تفریح">
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="kicker-tag">Easter Egg · کلید M</span>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="بستن">
            <X size={16} />
          </button>
        </div>

        <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }} className="ltr">
          {current.title}
        </h3>

        <div style={{ borderRadius: 'var(--radius-xs)', overflow: 'hidden', border: '1px solid var(--rule)', background: 'var(--bg-surface-alt)' }}>
          <SafeImage url={current.imageUrl} alt={current.title} className="safe-img" />
        </div>

        {current.kind === 'xkcd' && (current.altFa || current.alt) && (
          <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
            {current.altFa || current.alt}
          </p>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
            {current.kind === 'meme' ? current.source : 'xkcd.com'}
          </span>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            {pool.length > 1 && (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setIndex((prev) => (prev + 1) % pool.length)}
              >
                <Shuffle size={14} /> یکی دیگه
              </button>
            )}
            {current.link && (
              <a href={current.link} target="_blank" rel="noreferrer" className="btn-solid">
                منبع <ExternalLink size={13} />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
