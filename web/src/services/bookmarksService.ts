export interface BookmarkItem {
  id: string;
  title: string;
  url: string;
  source: string;
  kind: 'news' | 'repo' | 'paper' | 'job' | 'video' | 'telegram' | 'media';
  savedAt: string;
}

const STORAGE_KEY = 'morning_bookmarks_v1';

export function loadBookmarks(): BookmarkItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is BookmarkItem =>
        Boolean(x && typeof x.id === 'string' && typeof x.title === 'string' && typeof x.url === 'string'),
    );
  } catch {
    return [];
  }
}

export function saveBookmarks(items: BookmarkItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 120)));
  } catch {
    // Ignore storage quota errors
  }
}

export function toggleBookmark(
  current: BookmarkItem[],
  candidate: Omit<BookmarkItem, 'savedAt'>,
): BookmarkItem[] {
  const exists = current.some((item) => item.id === candidate.id);
  const next = exists
    ? current.filter((item) => item.id !== candidate.id)
    : [{ ...candidate, savedAt: new Date().toISOString() }, ...current];
  saveBookmarks(next);
  return next;
}
