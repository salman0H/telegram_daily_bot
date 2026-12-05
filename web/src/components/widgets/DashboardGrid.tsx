import { Col, Row } from 'antd';
import { SiteDataBundle } from '../../services/dataService';
import { UserProfile } from '../../services/profileService';
import { CalendarWidget } from './CalendarWidget';
import { HeroWidget } from './HeroWidget';
import { MusicWidget } from './MusicWidget';
import { NasaWidget } from './NasaWidget';
import { WeatherWidget } from './WeatherWidget';

interface Props {
  data: SiteDataBundle;
  profile: UserProfile;
}

export function DashboardGrid({ data, profile }: Props) {
  const topWidgets: Array<{ key: string; node: React.ReactNode }> = [];
  if (data.calendar) topWidgets.push({ key: 'calendar', node: <CalendarWidget calendar={data.calendar} /> });
  if (data.weather) topWidgets.push({ key: 'weather', node: <WeatherWidget weather={data.weather} /> });
  if (data.music) topWidgets.push({ key: 'music', node: <MusicWidget music={data.music} /> });
  if (data.nasa) topWidgets.push({ key: 'nasa', node: <NasaWidget nasa={data.nasa} /> });

  return (
    <section
      aria-label="داشبورد ویجت‌های روزانه"
      style={{ padding: '1.25rem 0 1.5rem', borderBottom: '2px solid var(--rule-strong)', display: 'grid', gap: '1rem' }}
    >
      {/* Top Modular Tooltip Widget Strip (Date/History, Weather, Music, NASA) */}
      {topWidgets.length > 0 && (
        <Row gutter={[12, 12]}>
          {topWidgets.map((w) => (
            <Col key={w.key} xs={24} sm={12} lg={6}>
              {w.node}
            </Col>
          ))}
        </Row>
      )}

      {/* Personalized Hero Widget */}
      <HeroWidget data={data} profile={profile} />
    </section>
  );
}
