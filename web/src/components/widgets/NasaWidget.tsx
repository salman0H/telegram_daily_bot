import { Card, Popover, Space, Tag } from 'antd';
import { ExternalLink, Telescope } from 'lucide-react';
import { NasaEnvelope } from '../../schemas/dataSchemas';
import { SafeImage } from '../SafeImage';

interface Props {
  nasa: NasaEnvelope | null;
}

export function NasaWidget({ nasa }: Props) {
  if (!nasa) return null;
  const { data, metadata } = nasa;

  const popoverContent = (
    <div style={{ width: 290, display: 'grid', gap: '0.6rem' }}>
      <div style={{ width: '100%', aspectRatio: '16 / 10', borderRadius: 4, overflow: 'hidden', border: '1px solid var(--rule)' }}>
        <SafeImage url={data.image?.url} fallbackUrl={data.image?.fallback_url} alt={data.title} source={data.copyright} />
      </div>
      <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', lineHeight: 1.7 }}>
        {data.explanation.slice(0, 180)}
        {data.explanation.length > 180 ? '…' : ''}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem' }}>
        <a href="#section-nasa" className="expand-btn">رفتن به بخش ناسا</a>
        <a href={data.source_url} target="_blank" rel="noreferrer" className="expand-btn">
          منبع <ExternalLink size={11} />
        </a>
      </div>
    </div>
  );

  return (
    <Popover content={popoverContent} title={`منتخب نجومی ناسا · ${data.date}`} trigger={['hover', 'click']} placement="bottom">
      <Card
        hoverable
        style={{ height: '100%' }}
        styles={{ body: { padding: '16px 18px', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 } }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Space size={6} style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', fontWeight: 700 }}>
            <Telescope size={15} />
            <span>نجوم ناسا (APOD)</span>
          </Space>
          <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>{data.date}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 58, height: 58, borderRadius: 8, overflow: 'hidden', flexShrink: 0, border: '1px solid var(--rule)' }}>
            <SafeImage url={data.image?.url} fallbackUrl={data.image?.fallback_url} alt={data.title} placeholderLabel="✦" />
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: '0.9rem', lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
              {data.title}
            </div>
          </div>
        </div>

        <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>هاور برای جزئیات نجومی</span>
          {metadata.fallback_used && <Tag color="warning" style={{ margin: 0, fontSize: '0.68rem' }}>قبلی</Tag>}
        </div>
      </Card>
    </Popover>
  );
}
