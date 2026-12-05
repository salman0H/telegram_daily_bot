import { NewsItem } from '../schemas/dataSchemas';

export type HeroFocus = 'auto' | 'news' | 'hacker_news' | 'nasa';

export interface UserProfile {
  name: string;
  interests: string[];
  keywords: string[];
  heroFocus: HeroFocus;
  hiddenSections: string[];
  showFunCorner: boolean;
}

const STORAGE_KEY = 'morning_user_profile_v1';

export const AVAILABLE_INTERESTS = [
  'هوش مصنوعی',
  'فناوری',
  'برنامه‌نویسی',
  'اقتصاد',
  'جهان و جامعه',
  'فرهنگ و هنر',
  'علم و نجوم',
  'ورزش',
  'موسیقی',
  'یادگیری',
];

export const DEFAULT_PROFILE: UserProfile = {
  name: '',
  interests: ['هوش مصنوعی', 'فناوری', 'برنامه‌نویسی'],
  keywords: ['AI', 'React', 'Python'],
  heroFocus: 'auto',
  hiddenSections: [],
  showFunCorner: true,
};

export function loadProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    return {
      name: typeof parsed.name === 'string' ? parsed.name.slice(0, 60) : '',
      interests: Array.isArray(parsed.interests)
        ? parsed.interests.filter((x): x is string => typeof x === 'string').slice(0, 12)
        : DEFAULT_PROFILE.interests,
      keywords: Array.isArray(parsed.keywords)
        ? parsed.keywords.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 20)
        : DEFAULT_PROFILE.keywords,
      heroFocus:
        parsed.heroFocus === 'news' || parsed.heroFocus === 'hacker_news' || parsed.heroFocus === 'nasa'
          ? parsed.heroFocus
          : 'auto',
      hiddenSections: Array.isArray(parsed.hiddenSections)
        ? parsed.hiddenSections.filter((x): x is string => typeof x === 'string')
        : [],
      showFunCorner: typeof parsed.showFunCorner === 'boolean' ? parsed.showFunCorner : true,
    };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function saveProfile(profile: UserProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function scoreItemForProfile(item: NewsItem, profile: UserProfile): { score: number; matched: string[] } {
  const haystack = `${item.title} ${item.original_title} ${item.summary} ${item.category} ${item.topics.join(' ')}`.toLowerCase();
  const matched: string[] = [];
  let score = item.importance * 2;

  for (const interest of profile.interests) {
    const needle = interest.trim().toLowerCase();
    if (needle && haystack.includes(needle)) {
      score += 8;
      matched.push(interest);
    }
  }
  for (const kw of profile.keywords) {
    const needle = kw.trim().toLowerCase();
    if (needle && haystack.includes(needle)) {
      score += 12;
      matched.push(kw);
    }
  }
  if (item.image?.url) score += 2;
  return { score, matched: Array.from(new Set(matched)).slice(0, 3) };
}

export function rankItems(items: NewsItem[], profile: UserProfile): Array<NewsItem & { _matched: string[]; _score: number }> {
  return items
    .map((item) => {
      const { score, matched } = scoreItemForProfile(item, profile);
      return { ...item, _matched: matched, _score: score };
    })
    .sort((a, b) => b._score - a._score);
}
