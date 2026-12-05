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
  const iosWidgets: Array<{ key: string; node: React.ReactNode }> = [];
  if (data.weather) iosWidgets.push({ key: 'weather', node: <WeatherWidget weather={data.weather} /> });
  if (data.calendar) iosWidgets.push({ key: 'calendar', node: <CalendarWidget calendar={data.calendar} /> });
  if (data.music) iosWidgets.push({ key: 'music', node: <MusicWidget music={data.music} /> });
  if (data.nasa) iosWidgets.push({ key: 'nasa', node: <NasaWidget nasa={data.nasa} /> });

  return (
    <section
      aria-label="داشبورد ویجت‌های روزانه"
      style={{ padding: '1.25rem 0 1.6rem', borderBottom: '2px solid var(--rule-strong)' }}
    >
      {/* iPhone-style Desktop Bento: Featured Hero alongside 2x2 Larger Widgets */}
      <Row gutter={[16, 16]} align="stretch">
        <Col xs={24} lg={13} xl={14} style={{ display: 'flex' }}>
          <div style={{ width: '100%', display: 'flex' }}>
            <HeroWidget data={data} profile={profile} />
          </div>
        </Col>

        {iosWidgets.length > 0 && (
          <Col xs={24} lg={11} xl={10}>
            <Row gutter={[14, 14]} style={{ height: '100%' }}>
              {iosWidgets.map((w) => (
                <Col key={w.key} xs={24} sm={12} style={{ display: 'flex' }}>
                  <div className="ios-widget-slot">{w.node}</div>
                </Col>
              ))}
            </Row>
          </Col>
        )}
      </Row>
    </section>
  );
}
