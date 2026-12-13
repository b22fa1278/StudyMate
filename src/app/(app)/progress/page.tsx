'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useCourses } from '@/lib/hooks';
import { addDays, fmtMinutes, isSameDay, startOfDay, startOfWeek, WEEKDAYS_SHORT, mnWeekdayIndex } from '@/lib/date';
import { courseColor, type FocusSession, type Task } from '@/lib/types';
import { CourseDot, Empty, PageHeader, Spinner } from '@/components/ui';

type Range = 7 | 30 | 120;

/** FR-10: ахицын тайлан */
export default function ProgressPage() {
  const supabase = createClient();
  const { courses } = useCourses();
  const [range, setRange] = useState<Range>(7);
  const [focus, setFocus] = useState<FocusSession[]>([]);
  const [done, setDone] = useState<Task[]>([]);
  const [openTasks, setOpenTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  const from = useMemo(() => (range === 120 ? startOfWeek(addDays(new Date(), -7 * 16 + 7)) : addDays(startOfDay(), -(range - 1))), [range]);

  const load = useCallback(async () => {
    setLoading(true);
    const iso = from.toISOString();
    const streakFrom = addDays(startOfDay(), -120).toISOString();
    const [f, d, o] = await Promise.all([
      supabase.from('focus_sessions').select('*').gte('started_at', range === 120 ? iso : streakFrom),
      supabase.from('tasks').select('*').eq('status', 'done').gte('completed_at', range === 120 ? iso : streakFrom),
      supabase.from('tasks').select('*').eq('status', 'todo'),
    ]);
    setFocus((f.data ?? []) as FocusSession[]);
    setDone((d.data ?? []) as Task[]);
    setOpenTasks((o.data ?? []) as Task[]);
    setLoading(false);
  }, [supabase, from, range]);
  useEffect(() => {
    void load();
  }, [load]);

  const inRange = <T,>(xs: T[], date: (x: T) => string | null) => xs.filter((x) => {
    const d = date(x);
    return d && new Date(d) >= from;
  });
  const f = inRange(focus, (x) => x.started_at);
  const t = inRange(done, (x) => x.completed_at);

  const focusMin = f.reduce((a, b) => a + b.duration_min, 0);
  const withDue = t.filter((x) => x.due_at);
  const onTime = withDue.filter((x) => new Date(x.completed_at!) <= new Date(x.due_at!)).length;
  const onTimePct = withDue.length ? Math.round((onTime / withDue.length) * 100) : null;
  const overdueNow = openTasks.filter((x) => x.due_at && new Date(x.due_at) < new Date()).length;

  // идэвхтэй өдрүүдийн цуваа (төвлөрсөн эсвэл ажил дуусгасан өдөр)
  const streak = useMemo(() => {
    const active = new Set<string>();
    focus.forEach((x) => active.add(startOfDay(new Date(x.started_at)).toDateString()));
    done.forEach((x) => x.completed_at && active.add(startOfDay(new Date(x.completed_at)).toDateString()));
    let n = 0;
    let d = startOfDay();
    if (!active.has(d.toDateString())) d = addDays(d, -1); // өнөөдөр хараахан эхлээгүй байж болно
    while (active.has(d.toDateString())) {
      n++;
      d = addDays(d, -1);
    }
    return n;
  }, [focus, done]);

  const buckets = useMemo(() => {
    if (range === 120) {
      return Array.from({ length: 16 }, (_, i) => {
        const s = addDays(from, i * 7);
        const e = addDays(s, 7);
        const within = (iso: string | null) => !!iso && new Date(iso) >= s && new Date(iso) < e;
        return { label: `${s.getMonth() + 1}/${s.getDate()}`, min: f.filter((x) => within(x.started_at)).reduce((a, b) => a + b.duration_min, 0), tasks: t.filter((x) => within(x.completed_at)).length, today: false };
      });
    }
    return Array.from({ length: range }, (_, i) => {
      const d = addDays(from, i);
      return {
        label: range === 7 ? WEEKDAYS_SHORT[mnWeekdayIndex(d)] : i % 5 === 0 || i === range - 1 ? `${d.getMonth() + 1}/${d.getDate()}` : '',
        min: f.filter((x) => isSameDay(new Date(x.started_at), d)).reduce((a, b) => a + b.duration_min, 0),
        tasks: t.filter((x) => isSameDay(new Date(x.completed_at!), d)).length,
        today: isSameDay(d, new Date()),
      };
    });
  }, [range, from, f, t]);
  const maxMin = Math.max(30, ...buckets.map((b) => b.min));

  const byCourse = useMemo(() => {
    const rows = courses.map((c) => ({
      course: c,
      min: f.filter((x) => x.course_id === c.id).reduce((a, b) => a + b.duration_min, 0),
      done: t.filter((x) => x.course_id === c.id).length,
      open: openTasks.filter((x) => x.course_id === c.id).length,
    }));
    return rows.sort((a, b) => b.min - a.min);
  }, [courses, f, t, openTasks]);
  const maxCourse = Math.max(1, ...byCourse.map((r) => r.min));

  const kpis = [
    { label: 'Төвлөрсөн хугацаа', value: fmtMinutes(focusMin), sub: `${f.length} Pomodoro` },
    { label: 'Дуусгасан ажил', value: String(t.length), sub: overdueNow ? `${overdueNow} хоцорсон байна` : 'Хоцорсон ажилгүй', warn: overdueNow > 0 },
    { label: 'Хугацаандаа', value: onTimePct === null ? '—' : `${onTimePct}%`, sub: withDue.length ? `${onTime}/${withDue.length} ажил` : 'Хугацаатай ажил алга' },
    { label: 'Идэвхтэй цуваа', value: `${streak} өдөр`, sub: streak >= 3 ? 'Гайхалтай, тасалдуулахгүй!' : 'Өдөр бүр бага ч гэсэн' },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Ахиц" sub="Хэр их төвлөрч, хэдэн ажлаа хугацаандаа дуусгаснаа хараарай.">
        <div className="seg" role="group" aria-label="Хугацааны хүрээ">
          {(
            [
              [7, '7 хоног'],
              [30, '30 өдөр'],
              [120, 'Улирал'],
            ] as const
          ).map(([v, l]) => (
            <button key={v} type="button" aria-pressed={range === v} className={`seg-btn ${range === v ? 'seg-on' : ''}`} onClick={() => setRange(v)}>
              {l}
            </button>
          ))}
        </div>
      </PageHeader>

      {loading ? (
        <Spinner />
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {kpis.map((k) => (
              <div key={k.label} className="card px-5 py-4">
                <div className="text-xs text-muted">{k.label}</div>
                <div className="mt-1 font-display text-[26px] font-bold text-head">{k.value}</div>
                <div className={`text-xs ${k.warn ? 'text-danger' : 'text-soft'}`}>{k.sub}</div>
              </div>
            ))}
          </div>

          <section aria-labelledby="p-chart" className="card mb-6 px-5 py-5">
            <div className="mb-4 flex flex-wrap items-center gap-4">
              <h2 id="p-chart" className="section-title mr-auto">
                {range === 120 ? '7 хоног бүрийн төвлөрөл' : 'Өдөр бүрийн төвлөрөл'}
              </h2>
              <span className="flex items-center gap-1.5 text-xs text-muted">
                <span className="h-2.5 w-2.5 rounded-sm bg-accent" /> Минут
              </span>
              <span className="flex items-center gap-1.5 text-xs text-muted">
                <span className="h-2.5 w-2.5 rounded-full bg-ok" /> Дуусгасан ажил
              </span>
            </div>
            <div className="flex h-48 items-end gap-[3px] sm:gap-1.5" role="img" aria-label={`Нийт ${fmtMinutes(focusMin)} төвлөрөл, ${t.length} ажил дуусгасан`}>
              {buckets.map((b, i) => (
                <div key={i} className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                  <span className="pointer-events-none absolute -top-1 z-10 hidden -translate-y-full whitespace-nowrap rounded-md bg-raised px-2 py-1 text-[11px] text-head shadow-[var(--shadow)] group-hover:block">
                    {fmtMinutes(b.min)} · {b.tasks} ажил
                  </span>
                  {b.tasks > 0 && range !== 30 && <span className="text-[10px] font-semibold text-ok">{b.tasks}</span>}
                  <span className={`w-full max-w-[36px] rounded-t-md ${b.min ? 'bg-accent' : 'bg-line'}`} style={{ height: `${Math.max(3, (b.min / maxMin) * 100)}%`, opacity: b.today || range !== 7 ? 1 : 0.75 }} />
                </div>
              ))}
            </div>
            <div className="mt-2 flex gap-[3px] sm:gap-1.5">
              {buckets.map((b, i) => (
                <span key={i} className={`min-w-0 flex-1 overflow-visible whitespace-nowrap text-center text-[11px] ${b.today ? 'font-bold text-head' : 'text-muted'}`}>
                  {b.label}
                </span>
              ))}
            </div>
          </section>

          <section aria-labelledby="p-courses" className="card px-5 py-5">
            <h2 id="p-courses" className="section-title mb-2">
              Хичээл тус бүрээр
            </h2>
            {byCourse.length === 0 ? (
              <Empty title="Хичээл бүртгэгдээгүй" text="Хуваарь хэсэгт хичээлээ нэмбэл энд задаргаа гарна." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted">
                      <th className="py-2 font-medium">Хичээл</th>
                      <th className="w-[40%] py-2 font-medium">Төвлөрөл</th>
                      <th className="py-2 text-right font-medium">Дуусгасан</th>
                      <th className="py-2 text-right font-medium">Үлдсэн</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byCourse.map((r) => (
                      <tr key={r.course.id} className="border-t border-line2">
                        <td className="py-2.5">
                          <span className="flex items-center gap-2 font-semibold text-head">
                            <CourseDot course={r.course} size={9} square /> {r.course.name}
                          </span>
                        </td>
                        <td className="py-2.5">
                          <span className="flex items-center gap-2">
                            <span className="h-2 flex-1 overflow-hidden rounded-full bg-line">
                              <span className="block h-full rounded-full" style={{ width: `${(r.min / maxCourse) * 100}%`, background: courseColor(r.course.color) }} />
                            </span>
                            <span className="w-16 text-right text-xs text-soft">{fmtMinutes(r.min)}</span>
                          </span>
                        </td>
                        <td className="py-2.5 text-right text-head">{r.done}</td>
                        <td className="py-2.5 text-right text-soft">{r.open}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
