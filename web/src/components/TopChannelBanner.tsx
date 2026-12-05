import { useState } from 'react';
import { Button, Space, Tag } from 'antd';
import { ExternalLink, Send, X } from 'lucide-react';
import { Manifest } from '../schemas/dataSchemas';

interface Props {
  promo: Manifest['bot_promo'];
}

export function TopChannelBanner({ promo }: Props) {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('morning_top_promo_dismissed') === '1';
    } catch {
      return false;
    }
  });

  if (dismissed) return null;

  const channelHandle = promo?.channel_handle || '@sentencedIntoMusic';
  const channelUrl = promo?.channel_url || 'https://t.me/sentencedIntoMusic';
  const botUrl = promo?.bot_url || '';

  const handleClose = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem('morning_top_promo_dismissed', '1');
    } catch {
      // ignore
    }
  };

  return (
    <div className="top-promo-bar" role="region" aria-label="معرفی کانال تلگرام">
      <div className="top-promo-inner">
        <Space wrap size={10} align="center">
          <Tag color="success" style={{ margin: 0, fontWeight: 700 }}>
            کانال تلگرام
          </Tag>
          <span style={{ fontSize: '0.84rem', fontWeight: 500 }}>
            برای دریافت خلاصهٔ صبحگاهی، موسیقی روز و فعال‌سازی بات شخصی عضو{' '}
            <strong className="ltr">{channelHandle}</strong> شوید.
          </span>
        </Space>

        <Space size={8} align="center">
          {channelUrl && (
            <Button size="small" type="primary" href={channelUrl} target="_blank" rel="noreferrer" icon={<Send size={12} />}>
              عضویت در کانال
            </Button>
          )}
          {botUrl && (
            <Button size="small" href={botUrl} target="_blank" rel="noreferrer" icon={<ExternalLink size={12} />}>
              بات
            </Button>
          )}
          <button type="button" className="btn-icon" onClick={handleClose} aria-label="بستن بنر" style={{ padding: 4 }}>
            <X size={13} />
          </button>
        </Space>
      </div>
    </div>
  );
}
