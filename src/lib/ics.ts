// Google Calendar, Apple Calendar, Outlook-д оруулах .ics файл үүсгэх (FR-12)
import { addDays, isoWeekday, pad, startOfDay } from './date';
import type { Course, Slot, Task } from './types';

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\;');
const utc = (d: Date) =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
const local = (d: Date, time: string) => {
  const [h, m] = time.split(':');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(Number(h))}${pad(Number(m))}00`;
};
/** RFC 5545: мөр 75 октетоос урт бол хуваана (энгийнчилсэн — тэмдэгтээр) */
const fold = (line: string) => {
  const out: string[] = [];
  let rest = line;
  while (rest.length > 70) {
    out.push(rest.slice(0, 70));
    rest = ' ' + rest.slice(70);
  }
  out.push(rest);
  return out.join('\r\n');
};

export function buildICS({
  tasks,
  slots,
  courses,
  weeks = 16,
  tz = 'Asia/Ulaanbaatar',
  now = new Date(),
}: {
  tasks: Task[];
  slots: Slot[];
  courses: Course[];
  weeks?: number;
  tz?: string;
  now?: Date;
}): string {
  const name = (id: string | null) => courses.find((c) => c.id === id)?.name ?? '';
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//StudyMate//MN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:StudyMate'];
  const stamp = utc(now);

  for (const t of tasks) {
    if (!t.due_at || t.status === 'done') continue;
    const end = new Date(t.due_at);
    const start = new Date(end.getTime() - 30 * 60_000);
    const course = name(t.course_id);
    lines.push(
      'BEGIN:VEVENT',
      `UID:task-${t.id}@studymate.mn`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${utc(start)}`,
      `DTEND:${utc(end)}`,
      fold(`SUMMARY:${esc((course ? `[${course}] ` : '') + t.title)}`),
      ...(t.description ? [fold(`DESCRIPTION:${esc(t.description)}`)] : []),
      'END:VEVENT',
    );
  }

  const today = startOfDay(now);
  for (const s of slots) {
    const delta = (s.weekday - isoWeekday(today) + 7) % 7;
    const first = addDays(today, delta);
    lines.push(
      'BEGIN:VEVENT',
      `UID:slot-${s.id}@studymate.mn`,
      `DTSTAMP:${stamp}`,
      `DTSTART;TZID=${tz}:${local(first, s.start_time)}`,
      `DTEND;TZID=${tz}:${local(first, s.end_time)}`,
      `RRULE:FREQ=WEEKLY;COUNT=${weeks}`,
      fold(`SUMMARY:${esc(`${name(s.course_id)} (${s.kind})`)}`),
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

export function downloadText(filename: string, text: string, mime = 'text/calendar;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
