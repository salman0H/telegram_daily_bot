/**
 * Live browser clock formatting in Jalali (Persian) & Gregorian calendars,
 * completely independent of the frozen GitHub Actions snapshot timestamp.
 */

export interface LiveClockInfo {
  weekday: string;
  jalaliDate: string;
  clock: string;
  gregorianDate: string;
}

export function formatLiveClock(date: Date, timeZone = 'Asia/Tehran'): LiveClockInfo {
  try {
    const weekday = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      weekday: 'long',
      timeZone,
    }).format(date);

    const jalaliDate = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone,
    }).format(date);

    const clock = new Intl.DateTimeFormat('fa-IR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone,
    }).format(date);

    const gregorianDate = new Intl.DateTimeFormat('en-CA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone,
    }).format(date);

    return { weekday, jalaliDate, clock, gregorianDate };
  } catch {
    return {
      weekday: '',
      jalaliDate: date.toLocaleDateString('fa-IR'),
      clock: date.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
      gregorianDate: date.toISOString().slice(0, 10),
    };
  }
}

export function formatUpdateMeta(isoTimestamp: string, now: Date, timeZone = 'Asia/Tehran'): {
  timeText: string;
  relativeText: string;
} {
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) {
    return { timeText: '', relativeText: '' };
  }

  let timeText = '';
  try {
    timeText = new Intl.DateTimeFormat('fa-IR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone,
    }).format(parsed);
  } catch {
    timeText = parsed.toTimeString().slice(0, 5);
  }

  const diffMin = Math.max(0, Math.floor((now.getTime() - parsed.getTime()) / 60000));
  let relativeText = 'هم‌اکنون';
  if (diffMin >= 1 && diffMin < 60) {
    relativeText = `${diffMin.toLocaleString('fa-IR')} دقیقه پیش`;
  } else if (diffMin >= 60 && diffMin < 24 * 60) {
    const hours = Math.floor(diffMin / 60);
    relativeText = `${hours.toLocaleString('fa-IR')} ساعت پیش`;
  } else if (diffMin >= 24 * 60) {
    const days = Math.floor(diffMin / (24 * 60));
    relativeText = `${days.toLocaleString('fa-IR')} روز پیش`;
  }

  return { timeText, relativeText };
}
