import { ExternalLink, Send } from 'lucide-react';
import { Manifest } from '../schemas/dataSchemas';

interface Props {
  promo: Manifest['bot_promo'];
}

export function BotPromoBand({ promo }: Props) {
  const botName = promo?.bot_name || 'Morning Bot';
  const channelHandle = promo?.channel_handle || '@sentencedIntoMusic';
  const channelUrl = promo?.channel_url || 'https://t.me/sentencedIntoMusic';
  const botUrl = promo?.bot_url || '';

  return (
    <section className="promo-band" aria-label="معرفی Morning Bot و کانال تلگرام">
      <div style={{ maxWidth: '640px' }}>
        <div className="kicker-row" style={{ marginBottom: '0.35rem' }}>
          <span className="kicker-tag">اکوسیستم تلگرام</span>
          <span className="mono">{channelHandle}</span>
        </div>
        <h2 style={{ margin: '0 0 0.35rem', fontSize: '1.15rem', fontWeight: 800 }}>
          نسخهٔ خلاصهٔ روزانه را مستقیم در تلگرام دریافت کنید
        </h2>
        <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
          {botName} هر صبح گزارش فشردهٔ آب‌وهوا، خبرها، موسیقی و یادگیری را به تلگرام می‌فرستد.
          عضویت در کانال {channelHandle} دسترسی مستقیم به گزارش شخصی بات را هم فعال می‌کند.
        </p>
      </div>

      <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
        {channelUrl && (
          <a href={channelUrl} target="_blank" rel="noreferrer" className="btn-solid">
            <Send size={14} /> عضویت در کانال تلگرام
          </a>
        )}
        {botUrl && (
          <a href={botUrl} target="_blank" rel="noreferrer" className="btn-ghost">
            شروع {botName} <ExternalLink size={13} />
          </a>
        )}
      </div>
    </section>
  );
}
