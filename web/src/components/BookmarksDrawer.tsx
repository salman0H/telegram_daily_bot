import { Drawer } from 'antd';
import { Bookmark, ExternalLink, Trash2 } from 'lucide-react';
import { BookmarkItem } from '../services/bookmarksService';

interface BookmarksDrawerProps {
  open: boolean;
  bookmarks: BookmarkItem[];
  onRemove: (id: string) => void;
  onClearAll: () => void;
  onClose: () => void;
}

const KIND_LABELS: Record<BookmarkItem['kind'], string> = {
  news: 'خبر',
  repo: 'گیت‌هاب',
  paper: 'مقاله AI',
  job: 'شغل',
  video: 'یوتیوب',
  telegram: 'تلگرام',
  media: 'رسانه',
};

export function BookmarksDrawer({
  open,
  bookmarks,
  onRemove,
  onClearAll,
  onClose,
}: BookmarksDrawerProps) {
  return (
    <Drawer
      title={
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <Bookmark size={16} /> نشان‌شده‌ها ({bookmarks.length})
        </span>
      }
      placement="left"
      open={open}
      onClose={onClose}
      extra={
        bookmarks.length > 0 ? (
          <button type="button" className="btn-ghost" onClick={onClearAll}>
            پاک کردن همه
          </button>
        ) : null
      }
    >
      {bookmarks.length === 0 ? (
        <div className="empty-state">
          هنوز موردی ذخیره نکرده‌اید. روی آیکون نشانک کنار شغل‌ها، ریپوها، ویدیوها یا پست‌های تلگرام کلیک کنید.
        </div>
      ) : (
        <div className="compact-list">
          {bookmarks.map((item) => (
            <div key={item.id} className="compact-row-card">
              <div className="intel-card-top">
                <span className="source-pill">
                  {KIND_LABELS[item.kind]} · {item.source}
                </span>
                <button
                  type="button"
                  className="bookmark-btn"
                  aria-label="حذف"
                  onClick={() => onRemove(item.id)}
                >
                  <Trash2 size={13} />
                </button>
              </div>
              <a
                href={item.url}
                target="_blank"
                rel="noreferrer"
                className="intel-card-title"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 4 }}
              >
                <span>{item.title}</span>
                <ExternalLink size={12} />
              </a>
            </div>
          ))}
        </div>
      )}
    </Drawer>
  );
}
