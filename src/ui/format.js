// Display formatting. Times are shown in the device's time zone with the UTC offset.
import { toDMS } from '../lib/astro/angles.js';

/** "UTC+05:30" for the device's offset at that date. */
export function utcOffset(date) {
  const minutes = -date.getTimezoneOffset();
  const sign = minutes >= 0 ? '+' : '-';
  const abs = Math.abs(minutes);
  return `UTC${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}

const dateTimeFmt = new Intl.DateTimeFormat(undefined, {
  weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});
const dateFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const dateTimeShortFmt = new Intl.DateTimeFormat(undefined, {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

export const formatDateTime = (date) => dateTimeFmt.format(date);
export const formatDate = (date) => dateFmt.format(date);
export const formatDateTimeShort = (date) => dateTimeShortFmt.format(date);

/** Degrees within a sign as 23° 24′ 10″ (whole seconds). */
export function formatDegree(deg, { seconds = true } = {}) {
  const { d, m, s } = toDMS(deg, 0);
  return seconds ? `${d}° ${String(m).padStart(2, '0')}′ ${String(s).padStart(2, '0')}″` : `${d}° ${String(m).padStart(2, '0')}′`;
}

/** Value for <input type="datetime-local"> in local time. */
export function toLocalInputValue(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Speed in degrees a day, signed, three decimals. */
export function formatSpeed(speed) {
  const sign = speed < 0 ? '-' : '+';
  return `${sign}${Math.abs(speed).toFixed(3)}°`;
}
