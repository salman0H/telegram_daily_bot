import { useEffect, useMemo, useState } from 'react';
import { Button, Modal, Space, Tag } from 'antd';
import { ExternalLink, Shuffle } from 'lucide-react';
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

  if (pool.length === 0) return null;

  const current = pool[index % pool.length];

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
          <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
            {current.kind === 'meme' ? current.source : 'xkcd.com'}
          </span>
          <Space>
            {pool.length > 1 && (
              <Button size="small" icon={<Shuffle size={13} />} onClick={() => setIndex((prev) => (prev + 1) % pool.length)}>
                یکی دیگه
              </Button>
            )}
            {current.link && (
              <Button size="small" type="primary" href={current.link} target="_blank" rel="noreferrer">
                منبع <ExternalLink size={12} />
              </Button>
            )}
          </Space>
        </div>
      }
      title={
        <Space size={8}>
          <Tag color="success" style={{ margin: 0 }}>Easter Egg · کلید M</Tag>
          <span className="ltr" style={{ fontSize: '0.92rem' }}>{current.title}</span>
        </Space>
      }
      width={560}
      centered
    >
      <div style={{ display: 'grid', gap: '0.75rem' }}>
        <div style={{ borderRadius: 6, overflow: 'hidden', border: '1px solid var(--rule)', background: 'var(--bg-surface-alt)' }}>
          <SafeImage url={current.imageUrl} alt={current.title} className="safe-img" />
        </div>
        {current.kind === 'xkcd' && (current.altFa || current.alt) && (
          <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
            {current.altFa || current.alt}
          </p>
        )}
      </div>
    </Modal>
  );
}
