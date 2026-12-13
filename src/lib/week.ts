import { addDays, isoWeekday, isSameDay, shortTime, WEEKDAYS_SHORT } from './date';
import type { Course, Slot, Task, TaskKind } from './types';

/** Ажлын төрлийн өнгө (хоёр горимд ижил, дээр нь бараан бичвэр) */
export const KIND_COLOR: Record<TaskKind, string> = { exam: '#f87171', assignment: '#fbbf24', personal: '#34d399' };
export const KIND_LABEL: Record<TaskKind, string> = { exam: 'Шалгалт', assignment: 'Даалгавар', personal: 'Хувийн' };
/** Хичээлийн өнгөний бараан горимын утга (CSS хувьсагч canvas дээр ажиллахгүй тул) */
export const COURSE_HEX: Record<string, string> = { blue: '#60a5fa', green: '#34d399', amber: '#fbbf24', violet: '#a78bfa', red: '#f87171', cyan: '#22d3ee', pink: '#f472b6', slate: '#94a3b8' };

export type WeekDay = {
  date: Date;
  label: string;
  isToday: boolean;
  classes: { id: string; time: string; name: string; color: string; room: string | null }[];
  tasks: (Task & { time: string; color: string })[];
};

/** 7 хоногийн өдөр бүрд: тухайн гаригийн хичээл (семестрийн хуваарь) + хугацаа нь тэр өдөр болох ажил */
export function buildWeek(start: Date, slots: Slot[], tasks: Task[], byId: (id: string | null) => Course | null): WeekDay[] {
  const now = new Date();
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i);
    return {
      date,
      label: WEEKDAYS_SHORT[i],
      isToday: isSameDay(date, now),
      classes: slots
        .filter((s) => s.weekday === isoWeekday(date))
        .sort((a, b) => a.start_time.localeCompare(b.start_time))
        .map((s) => {
          const c = byId(s.course_id);
          return { id: s.id, time: shortTime(s.start_time), name: c?.name ?? 'Хичээл', color: COURSE_HEX[c?.color ?? 'slate'], room: c?.room ?? null };
        }),
      tasks: tasks
        .filter((t) => t.due_at && isSameDay(new Date(t.due_at), date))
        .sort((a, b) => (a.due_at ?? '').localeCompare(b.due_at ?? ''))
        .map((t) => {
          const d = new Date(t.due_at!);
          return { ...t, time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`, color: KIND_COLOR[t.kind] };
        }),
    };
  });
}
