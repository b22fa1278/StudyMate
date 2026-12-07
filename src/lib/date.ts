// Монгол хэл дээрх огноо, цагийн туслах функцууд (NFR-01)

export const WEEKDAYS = ['Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба', 'Ням'];
export const WEEKDAYS_SHORT = ['Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя', 'Ня'];
export const MONTHS = Array.from({ length: 12 }, (_, i) => `${i + 1}-р сар`);

const DAY_MS = 86_400_000;

export const pad = (n: number) => String(n).padStart(2, '0');

/** 0 = Даваа ... 6 = Ням */
export const mnWeekdayIndex = (d: Date) => (d.getDay() + 6) % 7;
/** 1 = Даваа ... 7 = Ням (schedule_slots.weekday) */
export const isoWeekday = (d: Date) => mnWeekdayIndex(d) + 1;

export const hm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
/** "09:40:00" → "09:40" */
export const shortTime = (t: string) => t.slice(0, 5);
/** "09:40" → 9.666… */
export const timeToHours = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h + m / 60;
};

export function startOfDay(d: Date = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
export function endOfDay(d: Date = new Date()) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}
export function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
export const startOfWeek = (d: Date = new Date()) => addDays(startOfDay(d), -mnWeekdayIndex(d));
export const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
export const isSameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
export const daysBetween = (a: Date, b: Date) => Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / DAY_MS);

/** "12-р сарын 8" */
export const formatDay = (d: Date) => `${d.getMonth() + 1}-р сарын ${d.getDate()}`;
/** "Мягмар, 12-р сарын 8" */
export const formatLong = (d: Date) => `${WEEKDAYS[mnWeekdayIndex(d)]}, ${formatDay(d)}`;
/** "2026.12.08 14:00" */
export const formatDateTime = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${hm(d)}`;
};

export type DueTone = 'overdue' | 'soon' | 'normal' | 'none';

/** Хугацааг хүнд ойлгомжтой бичиглэлээр: "Өнөөдөр 23:59", "2 өдөр хоцорсон" */
export function dueLabel(iso: string | null, now: Date = new Date()): { text: string; tone: DueTone } {
  if (!iso) return { text: 'Хугацаагүй', tone: 'none' };
  const d = new Date(iso);
  if (d < now) {
    const days = daysBetween(d, now);
    return { text: days === 0 ? `Хоцорсон · ${hm(d)}` : `${days} өдөр хоцорсон`, tone: 'overdue' };
  }
  const diff = daysBetween(now, d);
  if (diff === 0) return { text: `Өнөөдөр ${hm(d)}`, tone: 'soon' };
  if (diff === 1) return { text: `Маргааш ${hm(d)}`, tone: 'soon' };
  if (diff < 7) return { text: `${WEEKDAYS[mnWeekdayIndex(d)]} ${hm(d)}`, tone: 'normal' };
  return { text: `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${hm(d)}`, tone: 'normal' };
}

/** ISO → <input type="datetime-local"> утга */
export function toLocalInput(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${hm(d)}`;
}
export const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);

export const REMINDER_OPTIONS: { minutes: number; label: string }[] = [
  { minutes: 10080, label: '7 хоногийн өмнө' },
  { minutes: 4320, label: '3 өдрийн өмнө' },
  { minutes: 1440, label: '1 өдрийн өмнө' },
  { minutes: 180, label: '3 цагийн өмнө' },
  { minutes: 60, label: '1 цагийн өмнө' },
  { minutes: 15, label: '15 минутын өмнө' },
];

/** 125 → "2 ц 5 мин" */
export function fmtMinutes(m: number) {
  const h = Math.floor(m / 60);
  const r = Math.round(m % 60);
  if (h === 0) return `${r} мин`;
  return r === 0 ? `${h} цаг` : `${h} ц ${r} мин`;
}

/** Нийтлэг 90 минутын хичээлийн цагууд — жишээ; сургуулиараа засаж болно. */
export const CLASS_PERIODS: { label: string; start: string; end: string }[] = [
  { label: '1-р цаг', start: '08:00', end: '09:30' },
  { label: '2-р цаг', start: '09:40', end: '11:10' },
  { label: '3-р цаг', start: '11:20', end: '12:50' },
  { label: '4-р цаг', start: '14:00', end: '15:30' },
  { label: '5-р цаг', start: '15:40', end: '17:10' },
  { label: '6-р цаг', start: '17:20', end: '18:50' },
];
