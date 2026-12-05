import { Card, Popover, Space, Tag, Tooltip } from 'antd';
import { Cloud, Droplets, Info, Wind } from 'lucide-react';
import { WeatherEnvelope } from '../../schemas/dataSchemas';

interface Props {
  weather: WeatherEnvelope | null;
}

export function WeatherWidget({ weather }: Props) {
  if (!weather) return null;
  const { data, metadata } = weather;
  const cur = data.current;

  const popoverContent = (
    <div style={{ width: 280, display: 'grid', gap: '0.65rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Droplets size={13} /> رطوبت: <strong>{cur.humidity}٪</strong>
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Wind size={13} /> باد: <strong className="mono">{cur.wind_speed} m/s</strong>
        </span>
      </div>
      {typeof cur.feels_like === 'number' && (
        <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
          دمای احساس‌شده: <strong className="mono">{Math.round(cur.feels_like)}°C</strong>
        </div>
      )}
      {data.forecast.length > 0 && (
        <div style={{ borderTop: '1px solid var(--rule)', paddingTop: '0.55rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, marginBottom: '0.45rem', color: 'var(--ink-muted)' }}>
            پیش‌بینی ۱۲ ساعت آینده
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.4rem' }}>
            {data.forecast.slice(0, 4).map((slot, i) => (
              <Tooltip key={i} title={`${slot.local_time} — ${slot.description}`}>
                <div
                  style={{
                    padding: '0.4rem 0.55rem',
                    borderRadius: 4,
                    border: '1px solid var(--rule)',
                    background: 'var(--bg-canvas)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: '0.76rem',
                  }}
                >
                  <span className="mono">{slot.local_time.split('، ')[1] || slot.local_time}</span>
                  <strong className="mono">{Math.round(slot.temp)}°C</strong>
                </div>
              </Tooltip>
            ))}
          </div>
        </div>
      )}
      <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>منبع: {data.source}</div>
    </div>
  );

  return (
    <Popover content={popoverContent} title={`آب‌وهوای ${data.city}`} trigger={['hover', 'click']} placement="bottom">
      <Card
        size="small"
        hoverable
        style={{ height: '100%' }}
        styles={{ body: { padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 6 } }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Space size={6} style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', fontWeight: 700 }}>
            <Cloud size={13} />
            <span>آب‌وهوای {data.city}</span>
          </Space>
          <Tooltip title="جزئیات رطوبت، باد و پیش‌بینی ۱۲ ساعته">
            <Info size={13} style={{ color: 'var(--ink-muted)' }} />
          </Tooltip>
        </div>

        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 }}>
          <strong className="mono" style={{ fontSize: '1.35rem', lineHeight: 1.1 }}>
            {Math.round(cur.temp)}°C
          </strong>
          <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>{cur.description}</span>
        </div>

        <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>رطوبت {cur.humidity}٪ · باد {cur.wind_speed} m/s</span>
          {metadata.fallback_used && <Tag color="warning" style={{ margin: 0, fontSize: '0.68rem' }}>قبلی</Tag>}
        </div>
      </Card>
    </Popover>
  );
}
