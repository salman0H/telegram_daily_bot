/**
 * Real-time client-side weather via Open-Meteo (free for non-commercial use, no API key, open CORS).
 * Persists selected city in localStorage and falls back gracefully to weather.json when unavailable.
 */

export interface CityOption {
  id: string;
  label: string;
  lat: number;
  lon: number;
}

export const PRESET_CITIES: CityOption[] = [
  { id: 'mashhad', label: 'مشهد', lat: 36.2605, lon: 59.6168 },
  { id: 'tehran', label: 'تهران', lat: 35.6892, lon: 51.389 },
  { id: 'isfahan', label: 'اصفهان', lat: 32.6546, lon: 51.668 },
  { id: 'shiraz', label: 'شیراز', lat: 29.5918, lon: 52.5837 },
  { id: 'tabriz', label: 'تبریز', lat: 38.0962, lon: 46.2738 },
  { id: 'birjand', label: 'بیرجند', lat: 32.8663, lon: 59.2211 },
];

export interface LiveWeatherData {
  city: string;
  source: string;
  fetchedAt: string;
  current: {
    temp: number;
    feels_like: number | null;
    humidity: number;
    description: string;
    wind_speed: number;
  };
  forecast: Array<{
    local_time: string;
    temp: number;
    description: string;
  }>;
}

const CITY_STORAGE_KEY = 'morning_weather_city_v1';

export function loadSavedCityId(): string {
  try {
    const saved = localStorage.getItem(CITY_STORAGE_KEY);
    if (saved && PRESET_CITIES.some((c) => c.id === saved)) {
      return saved;
    }
  } catch {
    // ignore
  }
  return 'mashhad';
}

export function saveCityId(cityId: string): void {
  try {
    localStorage.setItem(CITY_STORAGE_KEY, cityId);
  } catch {
    // ignore
  }
}

export function describeWmoCode(code: number): string {
  if (code === 0) return 'آسمان صاف';
  if (code === 1) return 'عمدتاً صاف';
  if (code === 2) return 'نیمه‌ابری';
  if (code === 3) return 'ابری';
  if (code === 45 || code === 48) return 'مه‌آلود';
  if (code >= 51 && code <= 57) return 'نم‌نم باران';
  if (code >= 61 && code <= 67) return 'بارانی';
  if (code >= 71 && code <= 77) return 'برفی';
  if (code >= 80 && code <= 82) return 'رگبار باران';
  if (code === 85 || code === 86) return 'رگبار برف';
  if (code >= 95) return 'رعدوبرق';
  return 'معتدل';
}

export async function fetchLiveWeather(
  lat: number,
  lon: number,
  cityLabel: string,
): Promise<LiveWeatherData> {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m',
    hourly: 'temperature_2m,weather_code',
    wind_speed_unit: 'ms',
    timezone: 'auto',
    forecast_days: '2',
  });

  const resp = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`, {
    cache: 'no-store',
  });
  if (!resp.ok) {
    throw new Error(`Open-Meteo HTTP ${resp.status}`);
  }
  const raw = await resp.json();
  const cur = raw?.current;
  if (!cur || typeof cur.temperature_2m !== 'number') {
    throw new Error('Invalid Open-Meteo response');
  }

  const nowMs = Date.now();
  const times: string[] = Array.isArray(raw?.hourly?.time) ? raw.hourly.time : [];
  const temps: number[] = Array.isArray(raw?.hourly?.temperature_2m) ? raw.hourly.temperature_2m : [];
  const codes: number[] = Array.isArray(raw?.hourly?.weather_code) ? raw.hourly.weather_code : [];

  const forecast: LiveWeatherData['forecast'] = [];
  for (let i = 0; i < times.length && forecast.length < 4; i++) {
    const slotMs = new Date(times[i]).getTime();
    if (Number.isNaN(slotMs) || slotMs <= nowMs + 60 * 60 * 1000) continue;
    // Pick roughly every 3 hours
    const hour = new Date(times[i]).getHours();
    if (hour % 3 !== 0) continue;
    const hhmm = times[i].slice(11, 16);
    const mmdd = times[i].slice(5, 10).replace('-', '/');
    forecast.push({
      local_time: `${mmdd}، ${hhmm}`,
      temp: Number(temps[i] ?? cur.temperature_2m),
      description: describeWmoCode(Number(codes[i] ?? 0)),
    });
  }

  return {
    city: cityLabel,
    source: 'Open-Meteo (زنده)',
    fetchedAt: new Date().toISOString(),
    current: {
      temp: Number(cur.temperature_2m),
      feels_like: typeof cur.apparent_temperature === 'number' ? Number(cur.apparent_temperature) : null,
      humidity: Math.round(Number(cur.relative_humidity_2m ?? 0)),
      description: describeWmoCode(Number(cur.weather_code ?? 0)),
      wind_speed: Math.round(Number(cur.wind_speed_10m ?? 0) * 10) / 10,
    },
    forecast,
  };
}
