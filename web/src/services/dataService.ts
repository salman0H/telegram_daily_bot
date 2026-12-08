import { z } from 'zod';
import {
  CalendarEnvelope,
  CalendarEnvelopeSchema,
  DevDeskEnvelope,
  DevDeskEnvelopeSchema,
  FunEnvelope,
  FunEnvelopeSchema,
  GamesEnvelope,
  GamesEnvelopeSchema,
  HackerNewsEnvelope,
  HackerNewsEnvelopeSchema,
  JobsEnvelope,
  JobsEnvelopeSchema,
  LearningEnvelope,
  LearningEnvelopeSchema,
  Manifest,
  ManifestSchema,
  MarketsEnvelope,
  MarketsEnvelopeSchema,
  MediaHubEnvelope,
  MediaHubEnvelopeSchema,
  MusicEnvelope,
  MusicEnvelopeSchema,
  NasaEnvelope,
  NasaEnvelopeSchema,
  NewsEnvelope,
  NewsEnvelopeSchema,
  PoetryEnvelope,
  PoetryEnvelopeSchema,
  SportsEnvelope,
  SportsEnvelopeSchema,
  TelegramEnvelope,
  TelegramEnvelopeSchema,
  VocabularyEnvelope,
  VocabularyEnvelopeSchema,
  WeatherEnvelope,
  WeatherEnvelopeSchema,
  YoutubeEnvelope,
  YoutubeEnvelopeSchema,
} from '../schemas/dataSchemas';

export type RoomId = 'brief' | 'news' | 'dev' | 'learning' | 'media' | 'feeds';

export interface SiteDataBundle {
  manifest: Manifest;
  weather: WeatherEnvelope | null;
  news: NewsEnvelope | null;
  hacker_news: HackerNewsEnvelope | null;
  sports: SportsEnvelope | null;
  music: MusicEnvelope | null;
  nasa: NasaEnvelope | null;
  learning: LearningEnvelope | null;
  vocabulary: VocabularyEnvelope | null;
  calendar: CalendarEnvelope | null;
  poetry: PoetryEnvelope | null;
  fun: FunEnvelope | null;
  youtube: YoutubeEnvelope | null;
  telegram: TelegramEnvelope | null;
  dev_desk: DevDeskEnvelope | null;
  jobs: JobsEnvelope | null;
  games: GamesEnvelope | null;
  media_hub: MediaHubEnvelope | null;
  markets: MarketsEnvelope | null;
}

type SectionKey = Exclude<keyof SiteDataBundle, 'manifest'>;

const SECTION_SCHEMAS: Record<SectionKey, z.ZodTypeAny> = {
  weather: WeatherEnvelopeSchema,
  news: NewsEnvelopeSchema,
  hacker_news: HackerNewsEnvelopeSchema,
  sports: SportsEnvelopeSchema,
  music: MusicEnvelopeSchema,
  nasa: NasaEnvelopeSchema,
  learning: LearningEnvelopeSchema,
  vocabulary: VocabularyEnvelopeSchema,
  calendar: CalendarEnvelopeSchema,
  poetry: PoetryEnvelopeSchema,
  fun: FunEnvelopeSchema,
  youtube: YoutubeEnvelopeSchema,
  telegram: TelegramEnvelopeSchema,
  dev_desk: DevDeskEnvelopeSchema,
  jobs: JobsEnvelopeSchema,
  games: GamesEnvelopeSchema,
  media_hub: MediaHubEnvelopeSchema,
  markets: MarketsEnvelopeSchema,
};

const ROOM_SECTIONS: Record<RoomId, SectionKey[]> = {
  brief: ['weather', 'calendar', 'news', 'music', 'nasa', 'games', 'youtube', 'media_hub'],
  news: ['news', 'markets', 'sports'],
  dev: ['dev_desk', 'jobs', 'hacker_news'],
  learning: ['learning', 'vocabulary', 'poetry'],
  media: ['youtube', 'music', 'games', 'media_hub', 'poetry', 'nasa'],
  feeds: ['telegram'],
};

const LIVE_MARKETS_URL =
  'https://raw.githubusercontent.com/salman0H/telegram_daily_bot/markets-data/markets.json';

const sectionCache = new Map<string, unknown>();

async function fetchValidated<T extends z.ZodTypeAny>(url: string, schema: T): Promise<z.infer<T> | null> {
  if (sectionCache.has(url)) {
    return sectionCache.get(url) as z.infer<T> | null;
  }
  try {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) return null;
    const raw = await response.json();
    const parsed = schema.safeParse(raw);
    const val = parsed.success ? (parsed.data as z.infer<T>) : null;
    sectionCache.set(url, val);
    return val;
  } catch {
    return null;
  }
}

export async function loadManifest(): Promise<Manifest> {
  const win = window as Window & { __MANIFEST_PROMISE__?: Promise<unknown> | null };
  if (win.__MANIFEST_PROMISE__) {
    const prefetched = await win.__MANIFEST_PROMISE__;
    win.__MANIFEST_PROMISE__ = null;
    if (prefetched) {
      const parsedPrefetch = ManifestSchema.safeParse(prefetched);
      if (parsedPrefetch.success) {
        return parsedPrefetch.data;
      }
    }
  }
  const base = './data';
  const manifestResp = await fetch(`${base}/manifest.json?ts=${Date.now()}`, { cache: 'no-store' });
  if (!manifestResp.ok) {
    throw new Error('فایل manifest.json در دسترس نیست.');
  }
  const manifestJson = await manifestResp.json();
  const parsedManifest = ManifestSchema.safeParse(manifestJson);
  if (!parsedManifest.success) {
    throw new Error('ساختار manifest.json معتبر نیست.');
  }
  return parsedManifest.data;
}

export function createEmptyBundle(manifest: Manifest): SiteDataBundle {
  return {
    manifest,
    weather: null,
    news: null,
    hacker_news: null,
    sports: null,
    music: null,
    nasa: null,
    learning: null,
    vocabulary: null,
    calendar: null,
    poetry: null,
    fun: null,
    youtube: null,
    telegram: null,
    dev_desk: null,
    jobs: null,
    games: null,
    media_hub: null,
    markets: null,
  };
}

export async function loadRoomSections(
  manifest: Manifest,
  room: RoomId,
  current: SiteDataBundle,
): Promise<SiteDataBundle> {
  const base = './data';
  const keys = ROOM_SECTIONS[room] || [];
  const next: SiteDataBundle = { ...current };

  const entries = await Promise.all(
    keys.map(async (key) => {
      if (next[key] !== null) return [key, next[key]] as const;
      if (key === 'markets') {
        // Prefer the 3-hourly lightweight markets-data branch; fall back to bundled ./data/markets.json
        const liveMarkets = await fetchValidated(
          `${LIVE_MARKETS_URL}?ts=${Math.floor(Date.now() / 60_000)}`,
          MarketsEnvelopeSchema,
        );
        if (liveMarkets) return [key, liveMarkets] as const;
      }
      const info = manifest.sections[key];
      if (!info || info.status !== 'valid' || !info.file) return [key, null] as const;
      const suffix = info.hash ? `?v=${encodeURIComponent(info.hash)}` : '';
      const url = `${base}/${info.file}${suffix}`;
      const value = await fetchValidated(url, SECTION_SCHEMAS[key]);
      return [key, value] as const;
    }),
  );

  for (const [key, value] of entries) {
    (next as unknown as Record<string, unknown>)[key] = value;
  }
  return next;
}

export async function loadSiteData(initialRoom: RoomId = 'brief'): Promise<SiteDataBundle> {
  const manifest = await loadManifest();
  const empty = createEmptyBundle(manifest);
  return loadRoomSections(manifest, initialRoom, empty);
}
