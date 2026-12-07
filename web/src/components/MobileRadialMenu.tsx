import { useState } from 'react';
import { ArrowUp, Bookmark, Palette, Plus, X } from 'lucide-react';

interface MobileRadialMenuProps {
  bookmarksCount: number;
  onOpenTheme: () => void;
  onOpenBookmarks: () => void;
  onScrollTop: () => void;
}

/**
 * macOS-inspired bottom-right quarter-circle radial fan menu for mobile.
 * Fans out 3 glass action buttons in a 90° arc (Theme, Bookmarks, Scroll-to-Top).
 */
export function MobileRadialMenu({
  bookmarksCount,
  onOpenTheme,
  onOpenBookmarks,
  onScrollTop,
}: MobileRadialMenuProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {open && (
        <div
          className="radial-backdrop"
          aria-hidden="true"
          onClick={() => setOpen(false)}
        />
      )}
      <div className={`radial-menu ${open ? 'open' : ''}`} aria-label="ابزارهای سریع">
        {/* Fan Item 1: Top (90°) — Scroll to top */}
        <button
          type="button"
          className="radial-item radial-item-1"
          aria-label="بازگشت به بالا"
          onClick={() => {
            setOpen(false);
            onScrollTop();
          }}
        >
          <ArrowUp size={17} />
        </button>

        {/* Fan Item 2: Diagonal (45°) — Bookmarks */}
        <button
          type="button"
          className="radial-item radial-item-2"
          aria-label="نشان‌شده‌ها"
          onClick={() => {
            setOpen(false);
            onOpenBookmarks();
          }}
        >
          <Bookmark size={16} />
          {bookmarksCount > 0 && <span className="radial-badge">{bookmarksCount}</span>}
        </button>

        {/* Fan Item 3: Left (0°) — Theme Modal */}
        <button
          type="button"
          className="radial-item radial-item-3"
          aria-label="انتخاب تم"
          onClick={() => {
            setOpen(false);
            onOpenTheme();
          }}
        >
          <Palette size={17} />
        </button>

        {/* Main Quarter-Circle Anchor Trigger */}
        <button
          type="button"
          className="radial-trigger"
          aria-expanded={open}
          aria-label={open ? 'بستن منوی سریع' : 'باز کردن منوی سریع'}
          onClick={() => setOpen((prev) => !prev)}
        >
          {open ? <X size={19} /> : <Plus size={20} />}
        </button>
      </div>
    </>
  );
}
