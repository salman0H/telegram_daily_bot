import { Card, Popover, Space, Tooltip } from 'antd';
import { ExternalLink, Music } from 'lucide-react';
import { MusicEnvelope } from '../../schemas/dataSchemas';
import { SafeImage } from '../SafeImage';

interface Props {
  music: MusicEnvelope | null;
}

export function MusicWidget({ music }: Props) {
  const track = music?.data.featured || music?.data.chart[0] || music?.data.new_releases[0];
  if (!track) return null;

  const popoverContent = (
    <div style={{ width: 250, display: 'grid', gap: '0.6rem' }}>
      <div style={{ width: '100%', aspectRatio: '1 / 1', borderRadius: 4, overflow: 'hidden', border: '1px solid var(--rule)' }}>
        <SafeImage url={track.image?.url} fallbackUrl={track.image?.fallback_url} alt={track.title} placeholderLabel="♪" />
      </div>
      <div>
        <div className="ltr" style={{ fontWeight: 700, fontSize: '0.9rem' }}>{track.title}</div>
        <div className="ltr" style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>{track.artist}</div>
      </div>
      <a href={track.url} target="_blank" rel="noreferrer" className="btn-solid" style={{ justifyContent: 'center' }}>
        شنیدن در {track.source || 'منبع'} <ExternalLink size={13} />
      </a>
    </div>
  );

  return (
    <Popover content={popoverContent} title="پیشنهاد موسیقی امروز" trigger={['hover', 'click']} placement="bottom">
      <Card
        hoverable
        style={{ height: '100%' }}
        styles={{ body: { padding: '16px 18px', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 } }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Space size={6} style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', fontWeight: 700 }}>
            <Music size={15} />
            <span>موسیقی روز</span>
          </Space>
          <span style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>{track.source}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 58, height: 58, borderRadius: 8, overflow: 'hidden', flexShrink: 0, border: '1px solid var(--rule)' }}>
            <SafeImage url={track.image?.url} fallbackUrl={track.image?.fallback_url} alt={track.title} placeholderLabel="♪" />
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <Tooltip title={`${track.title} — ${track.artist}`}>
              <div className="ltr" style={{ fontWeight: 700, fontSize: '0.94rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {track.title}
              </div>
            </Tooltip>
            <div className="ltr" style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {track.artist}
            </div>
          </div>
        </div>

        <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>کلیک یا هاور برای لینک پخش</div>
      </Card>
    </Popover>
  );
}
