import { useEffect, useState } from 'react';
import { Badge, Card, Popover, Space, Tag, Tooltip, Typography } from 'antd';
import { Calendar as CalendarIcon, ExternalLink, Info } from 'lucide-react';
import { CalendarEnvelope } from '../../schemas/dataSchemas';
import { formatLiveClock } from '../../services/timeService';

interface Props {
  calendar: CalendarEnvelope | null;
}

export function CalendarWidget({ calendar }: Props) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  if (!calendar) return null;
  const { data, metadata } = calendar;
  const live = formatLiveClock(now, data.timezone || 'Asia/Tehran');
  const todayFromWindow = data.days?.[live.gregorianDate];
  const activeDay = todayFromWindow || {
    date_gregorian: data.date_gregorian,
    date_jalali: data.date_jalali,
    is_holiday: data.is_holiday,
    events: data.events,
    available: data.available,
  };
  const snapshotIsToday = activeDay.date_gregorian === live.gregorianDate;
  const hasEvents = activeDay.events.length > 0;

  const popoverContent = (
    <div style={{ maxWidth: 300, display: 'grid', gap: '0.55rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem' }}>
        <span>تاریخ میلادی امروز:</span>
        <span className="mono">{live.gregorianDate}</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem' }}>
        <span>ساعت زنده:</span>
        <span>{live.clock}</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem' }}>
        <span>وضعیت تعطیلی:</span>
        <Tag color={activeDay.is_holiday ? 'warning' : 'default'} style={{ margin: 0 }}>
          {activeDay.is_holiday ? 'تعطیل رسمی' : 'روز کاری'}
        </Tag>
      </div>
      {!snapshotIsToday && (
        <Typography.Text type="warning" style={{ fontSize: '0.74rem' }}>
          مناسبت‌های زیر مربوط به آخرین اجرای بات ({activeDay.date_jalali}) است.
        </Typography.Text>
      )}
      <div style={{ borderTop: '1px solid var(--rule)', paddingTop: '0.5rem' }}>
        <div style={{ fontSize: '0.76rem', fontWeight: 700, marginBottom: '0.35rem', color: 'var(--ink-muted)' }}>
          مناسبت‌ها و رویدادهای امروز
        </div>
        {hasEvents ? (
          <ul style={{ margin: 0, paddingInlineStart: '1rem', fontSize: '0.82rem', display: 'grid', gap: '0.25rem' }}>
            {activeDay.events.map((ev, idx) => (
              <li key={idx}>{ev}</li>
            ))}
          </ul>
        ) : (
          <Typography.Text type="secondary" style={{ fontSize: '0.8rem' }}>
            مناسبت ثبت‌شده‌ای برای امروز در منبع وجود ندارد.
          </Typography.Text>
        )}
      </div>
      {data.source_url && (
        <a
          href={data.source_url}
          target="_blank"
          rel="noreferrer"
          style={{ fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: 4 }}
        >
          منبع: {data.source} <ExternalLink size={11} />
        </a>
      )}
    </div>
  );

  return (
    <Popover content={popoverContent} title={`تقویم و مناسبت‌های ${data.date_jalali}`} trigger={['hover', 'click']} placement="bottom">
      <Card
        size="small"
        hoverable
        style={{ height: '100%' }}
        styles={{ body: { padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 6 } }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Space size={6} style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', fontWeight: 700 }}>
            <CalendarIcon size={13} />
            <span>تقویم و مناسبت</span>
          </Space>
          <Tooltip title="برای دیدن جزئیات تاریخی و مناسبت‌ها کلیک یا هاور کنید">
            <Info size={13} style={{ color: 'var(--ink-muted)' }} />
          </Tooltip>
        </div>

        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 }}>
          <strong style={{ fontSize: '0.96rem' }}>{live.weekday}، {live.jalaliDate}</strong>
          <Badge status={activeDay.is_holiday ? 'warning' : 'success'} text={<span style={{ fontSize: '0.74rem' }}>{activeDay.is_holiday ? 'تعطیل' : 'عادی'}</span>} />
        </div>

        <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {hasEvents ? activeDay.events[0] : live.gregorianDate}
          </span>
          {(metadata.fallback_used || !snapshotIsToday) && (
            <Tag color="warning" style={{ margin: 0, fontSize: '0.68rem' }}>
              {snapshotIsToday ? 'قبلی' : 'در انتظار بروزرسانی'}
            </Tag>
          )}
        </div>
      </Card>
    </Popover>
  );
}
