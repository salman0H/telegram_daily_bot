import { z } from 'zod';
import {
  CalendarEnvelope,
  CalendarEnvelopeSchema,
  FunEnvelope,
  FunEnvelopeSchema,
  HackerNewsEnvelope,
  HackerNewsEnvelopeSchema,
  LearningEnvelope,
  LearningEnvelopeSchema,
  Manifest,
  ManifestSchema,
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
  VocabularyEnvelope,
  VocabularyEnvelopeSchema,
  WeatherEnvelope,
  WeatherEnvelopeSchema,
} from '../schemas/dataSchemas';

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
}

async function fetchValidated<T extends z.ZodTypeAny>(url: string, schema: T): Promise<z.infer<T> | null> {
  try {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) return null;
    const raw = await response.json();
    const parsed = schema.safeParse(raw);
    return parsed.success ? (parsed.data as z.infer<T>) : null;
  } catch {
    return null;
  }
}

export async function loadSiteData(): Promise<SiteDataBundle> {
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
  const manifest = parsedManifest.data;

  const sectionUrl = (name: string): string | null => {
    const info = manifest.sections[name];
    if (!info || info.status !== 'valid' || !info.file) return null;
    const suffix = info.hash ? `?v=${encodeURIComponent(info.hash)}` : '';
    return `${base}/${info.file}${suffix}`;
  };

  const loadSection = <T extends z.ZodTypeAny>(name: string, schema: T): Promise<z.infer<T> | null> => {
    const url = sectionUrl(name);
    return url ? fetchValidated(url, schema) : Promise.resolve(null);
  };

  const [
    weather,
    news,
    hacker_news,
    sports,
    music,
    nasa,
    learning,
    vocabulary,
    calendar,
    poetry,
    fun,
  ] = await Promise.all([
    loadSection('weather', WeatherEnvelopeSchema),
    loadSection('news', NewsEnvelopeSchema),
    loadSection('hacker_news', HackerNewsEnvelopeSchema),
    loadSection('sports', SportsEnvelopeSchema),
    loadSection('music', MusicEnvelopeSchema),
    loadSection('nasa', NasaEnvelopeSchema),
    loadSection('learning', LearningEnvelopeSchema),
    loadSection('vocabulary', VocabularyEnvelopeSchema),
    loadSection('calendar', CalendarEnvelopeSchema),
    loadSection('poetry', PoetryEnvelopeSchema),
    loadSection('fun', FunEnvelopeSchema),
  ]);

  return {
    manifest,
    weather,
    news,
    hacker_news,
    sports,
    music,
    nasa,
    learning,
    vocabulary,
    calendar,
    poetry,
    fun,
  };
}
