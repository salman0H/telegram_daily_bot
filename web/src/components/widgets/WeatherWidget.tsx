import { useCallback, useEffect, useState } from 'react';
import { Button, Card, Popover, Select, Space, Tag, Tooltip } from 'antd';
import { Cloud, Droplets, Info, LocateFixed, RefreshCw, Wind } from 'lucide-react';
import { WeatherEnvelope } from '../../schemas/dataSchemas';
import {
  fetchLiveWeather,
  LiveWeatherData,
  loadSavedCityId,
  PRESET_CITIES,
  saveCityId,
} from '../../services/liveWeatherService';

interface Props {
  weather: WeatherEnvelope | null;
}

export function WeatherWidget({ weather }: Props) {
  const [cityId, setCityId] = useState<string>(() => loadSavedCityId());
  const [live, setLive] = useState<LiveWeatherData | null>(null);
  const [loading, setLoading] = useState(false);

  const loadForCity = useCallback(async (id: string) => {
    const preset = PRESET_CITIES.find((c) => c.id === id) || PRESET_CITIES[0];
    setLoading(true);
    try {
      const fresh = await fetchLiveWeather(preset.lat, preset.lon, preset.label);
      setLive(fresh);
    } catch {
      // Silently keep previous live data or fall back to weather.json
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadForCity(cityId);
    const interval = window.setInterval(() => loadForCity(cityId), 15 * 60 * 1000);
    return () => window.clearInterval(interval);
  }, [cityId, loadForCity]);

  const handleCityChange = (nextId: string) => {
    setCityId(nextId);
    saveCityId(nextId);
  };

  const handleMyLocation = () => {
    if (!navigator.geolocation) return;
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const fresh = await fetchLiveWeather(pos.coords.latitude, pos.coords.longitude, 'موقعیت شما');
          setLive(fresh);
        } catch {
          // ignore
        } finally {
          setLoading(false);
        }
      },
      () => setLoading(false),
      { timeout: 8000 },
    );
  };

  const active = live
    ? {
        city: live.city,
        source: live.source,
        isLive: true,
        current: live.current,
        forecast: live.forecast,
      }
    : weather
      ? {
          city: weather.data.city,
          source: weather.data.source,
          isLive: false,
          current: {
            temp: weather.data.current.temp,
            feels_like: weather.data.current.feels_like ?? null,
            humidity: weather.data.current.humidity,
            description: weather.data.current.description,
            wind_speed: weather.data.current.wind_speed,
          },
          forecast: weather.data.forecast,
        }
      : null;

  if (!active) return null;
  const cur = active.current;

  const popoverContent = (
    <div style={{ width: 290, display: 'grid', gap: '0.65rem' }}>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <Select
          size="small"
          value={cityId}
          onChange={handleCityChange}
          style={{ flex: 1 }}
          options={PRESET_CITIES.map((c) => ({ value: c.id, label: c.label }))}
        />
        <Tooltip title="موقعیت فعلی من">
          <Button size="small" icon={<LocateFixed size={13} />} onClick={handleMyLocation} loading={loading} />
        </Tooltip>
        <Tooltip title="به‌روزرسانی لحظه‌ای">
          <Button size="small" icon={<RefreshCw size={13} />} onClick={() => loadForCity(cityId)} loading={loading} />
        </Tooltip>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Droplets size={13} /> رطوبت: <strong>{cur.humidity}٪</strong>
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Wind size={13} /> باد: <strong className="mono">{cur.wind_speed} m/s</strong>
        </span>
      </div>
      {typeof cur.feels_like === 'number' && (
        <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
          دمای احساس‌شده: <strong className="mono">{Math.round(cur.feels_like)}°C</strong>
        </div>
      )}
      {active.forecast.length > 0 && (
        <div style={{ borderTop: '1px solid var(--rule)', paddingTop: '0.55rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, marginBottom: '0.45rem', color: 'var(--ink-muted)' }}>
            پیش‌بینی ۱۲ ساعت آینده
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.4rem' }}>
            {active.forecast.slice(0, 4).map((slot, i) => (
              <Tooltip key={i} title={`${slot.local_time} — ${slot.description}`}>
                <div
                  style={{
                    padding: '0.4rem 0.55rem',
                    borderRadius: 4,
                    border: '1px solid var(--rule)',
                    background: 'var(--bg-canvas)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: '0.76rem',
                  }}
                >
                  <span className="mono">{slot.local_time.split('، ')[1] || slot.local_time}</span>
                  <strong className="mono">{Math.round(slot.temp)}°C</strong>
                </div>
              </Tooltip>
            ))}
          </div>
        </div>
      )}
      <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>منبع: {active.source}</div>
    </div>
  );

  return (
    <Popover content={popoverContent} title={`آب‌وهوای ${active.city}`} trigger={['hover', 'click']} placement="bottom">
      <Card
        size="small"
        hoverable
        style={{ height: '100%' }}
        styles={{ body: { padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 6 } }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Space size={6} style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', fontWeight: 700 }}>
            <Cloud size={13} />
            <span>آب‌وهوای {active.city}</span>
          </Space>
          <Space size={4}>
            {active.isLive && (
              <Tag color="success" style={{ margin: 0, fontSize: '0.65rem', lineHeight: '16px', padding: '0 5px' }}>
                زنده
              </Tag>
            )}
            <Tooltip title="کلیک یا هاور برای تغییر شهر و پیش‌بینی ۱۲ ساعته">
              <Info size={13} style={{ color: 'var(--ink-muted)' }} />
            </Tooltip>
          </Space>
        </div>

        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 }}>
          <strong className="mono" style={{ fontSize: '1.35rem', lineHeight: 1.1 }}>
            {Math.round(cur.temp)}°C
          </strong>
          <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>{cur.description}</span>
        </div>

        <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>رطوبت {cur.humidity}٪ · باد {cur.wind_speed} m/s</span>
          {!active.isLive && weather?.metadata.fallback_used && (
            <Tag color="warning" style={{ margin: 0, fontSize: '0.68rem' }}>قبلی</Tag>
          )}
        </div>
      </Card>
    </Popover>
  );
}
