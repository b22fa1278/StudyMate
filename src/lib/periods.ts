import type { Profile } from './types';

export type Period = { start: string; end: string };
export type LabeledPeriod = Period & { label: string };

/** Анхдагч 90 минутын цагууд — хэрэглэгч Хичээлийн хуваарь → «Цагийн хуваарь тохируулах»-аас өөрчилнө */
export const DEFAULT_PERIODS: Period[] = [
  { start: '08:00', end: '09:30' },
  { start: '09:40', end: '11:10' },
  { start: '11:20', end: '12:50' },
  { start: '14:00', end: '15:30' },
  { start: '15:40', end: '17:10' },
  { start: '17:20', end: '18:50' },
];

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
export const toTime = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/** Хэрэглэгчийн цагууд (эрэмбэлсэн, «N-р цаг» нэртэй) */
export function periodsOf(profile: Pick<Profile, 'class_periods'>): LabeledPeriod[] {
  const list = profile.class_periods?.length ? profile.class_periods : DEFAULT_PERIODS;
  return [...list].sort((a, b) => a.start.localeCompare(b.start)).map((p, i) => ({ ...p, label: `${i + 1}-р цаг` }));
}

/** Эхлэх цагт хамгийн ойр цагийн дугаар */
export function nearestPeriod(periods: Period[], time: string) {
  const t = toMin(time.slice(0, 5));
  let best = 0;
  periods.forEach((p, i) => {
    if (Math.abs(toMin(p.start) - t) < Math.abs(toMin(periods[best].start) - t)) best = i;
  });
  return best;
}

/** Хичээл [start, end) хооронд эхэлдэг цагуудын дугаар (дараалсан 2 цаг гэх мэт) */
export function coveredPeriods(periods: Period[], start: string, end: string) {
  const s = toMin(start.slice(0, 5));
  const e = toMin(end.slice(0, 5));
  const first = nearestPeriod(periods, start);
  return periods.map((_, i) => i).filter((i) => i === first || (toMin(periods[i].start) > s && toMin(periods[i].start) < e));
}

/** Хадгалахаас өмнө шалгах: эхлэх < дуусах, давхцахгүй */
export function validatePeriods(list: Period[]): string | null {
  if (!list.length) return 'Дор хаяж нэг цаг байх ёстой.';
  if (list.length > 12) return '12-оос олон цаг нэмэх боломжгүй.';
  const sorted = [...list].sort((a, b) => a.start.localeCompare(b.start));
  for (let i = 0; i < sorted.length; i++) {
    if (!sorted[i].start || !sorted[i].end) return 'Цаг бүрийн эхлэх, дуусах цагийг бөглөнө үү.';
    if (toMin(sorted[i].end) <= toMin(sorted[i].start)) return `${i + 1}-р цагийн дуусах цаг эхлэх цагаас хойш байх ёстой.`;
    if (i > 0 && toMin(sorted[i].start) < toMin(sorted[i - 1].end)) return `${i}-р болон ${i + 1}-р цаг давхцаж байна.`;
  }
  return null;
}

export const nextPeriodAfter = (p: Period | undefined): Period => {
  const s = p ? toMin(p.end) + 10 : 8 * 60;
  return { start: toTime(s), end: toTime(s + 90) };
};
