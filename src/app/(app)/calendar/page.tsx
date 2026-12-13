'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Plus, Smartphone } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { mnError, useCourses } from '@/lib/hooks';
import { addDays, formatDay, formatLong, isoWeekday, isSameDay, MONTHS, shortTime, startOfMonth, startOfWeek, WEEKDAYS_SHORT } from '@/lib/date';
import { exportCalendar } from '@/lib/export';
import { courseColor, type Slot, type Task } from '@/lib/types';
import { useApp } from '@/components/app-context';
import TaskForm from '@/components/TaskForm';
import TaskRow from '@/components/TaskRow';
import { CourseDot, Empty, PageHeader } from '@/components/ui';
import { buildWeek } from '@/lib/week';
import WeekBoard from './WeekBoard';
import WallpaperModal from './WallpaperModal';

/** FR-11: сарын хуанли (ажлын хугацаа + долоо хоногийн хичээл) */
export default function CalendarPage() {
  const supabase = createClient();
  const { toast } = useApp();
  const { courses, byId } = useCourses();
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selected, setSelected] = useState(() => new Date());
  const [tasks, setTasks] = useState<Task[]>([]);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [form, setForm] = useState<{ open: boolean; task: Task | null }>({ open: false, task: null });
  // «Сар» эсвэл «7 хоног» харагдац (сүүлд сонгосныг санана)
  const [view, setView] = useState<'month' | 'week'>('month');
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [weekTasks, setWeekTasks] = useState<Task[]>([]);
  const [wallpaper, setWallpaper] = useState(false);
  useEffect(() => {
    try {
      if (localStorage.getItem('sm-cal-view') === 'week') setView('week');
    } catch {}
  }, []);
  const switchView = (v: 'month' | 'week') => {
    setView(v);
    try {
      localStorage.setItem('sm-cal-view', v);
    } catch {}
  };

  const gridStart = startOfWeek(month);
  const days = useMemo(() => Array.from({ length: 42 }, (_, i) => addDays(gridStart, i)), [gridStart.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps

  const load = useCallback(async () => {
    const from = days[0].toISOString();
    const to = addDays(days[41], 1).toISOString();
    const [t, s] = await Promise.all([
      supabase.from('tasks').select('*').gte('due_at', from).lt('due_at', to).order('due_at'),
      supabase.from('schedule_slots').select('*').order('start_time'),
    ]);
    if (t.error) toast(mnError(t.error), 'error');
    setTasks((t.data ?? []) as Task[]);
    setSlots((s.data ?? []) as Slot[]);
  }, [supabase, days, toast]);
  useEffect(() => {
    void load();
  }, [load]);

  const loadWeek = useCallback(async () => {
    const { data, error } = await supabase.from('tasks').select('*').gte('due_at', weekStart.toISOString()).lt('due_at', addDays(weekStart, 7).toISOString()).order('due_at');
    if (error) toast(mnError(error), 'error');
    setWeekTasks((data ?? []) as Task[]);
  }, [supabase, weekStart, toast]);
  useEffect(() => {
    void loadWeek();
  }, [loadWeek]);
  const week = useMemo(() => buildWeek(weekStart, slots, weekTasks, byId), [weekStart, slots, weekTasks, byId]);

  const tasksOn = (d: Date) => tasks.filter((t) => t.due_at && isSameDay(new Date(t.due_at), d));
  const slotsOn = (d: Date) => slots.filter((s) => s.weekday === isoWeekday(d));
  const today = new Date();
  const selTasks = tasksOn(selected);
  const selSlots = slotsOn(selected);

  async function toggle(t: Task, done: boolean) {
    setTasks((xs) => xs.map((x) => (x.id === t.id ? { ...x, status: done ? 'done' : 'todo' } : x)));
    setWeekTasks((xs) => xs.map((x) => (x.id === t.id ? { ...x, status: done ? 'done' : 'todo' } : x)));
    const { error } = await supabase.from('tasks').update({ status: done ? 'done' : 'todo' }).eq('id', t.id);
    if (error) toast(mnError(error), 'error');
  }

  const shift = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));
  const defaultDue = new Date(selected.getFullYear(), selected.getMonth(), selected.getDate(), 23, 59);

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader title="Хуанли" sub="Ажлын хугацаа болон хичээлийн хуваарь нэг дор">
        <div className="seg" role="group" aria-label="Харагдац">
          <button type="button" aria-pressed={view === 'month'} onClick={() => switchView('month')} className={`seg-btn ${view === 'month' ? 'seg-on' : ''}`}>
            Сар
          </button>
          <button type="button" aria-pressed={view === 'week'} onClick={() => switchView('week')} className={`seg-btn ${view === 'week' ? 'seg-on' : ''}`}>
            7 хоног
          </button>
        </div>
        <button type="button" className="btn btn-accent" onClick={() => setWallpaper(true)}>
          <Smartphone size={15} /> Дэлгэцийн зураг
        </button>
        <button
          type="button"
          className="btn btn-outline"
          onClick={async () => {
            const n = await exportCalendar();
            toast(`${n} үйл явдлыг .ics файлаар татлаа`);
          }}
        >
          <Download size={15} /> .ics экспорт
        </button>
        <button type="button" className="btn btn-primary" onClick={() => setForm({ open: true, task: null })}>
          <Plus size={16} /> Ажил нэмэх
        </button>
      </PageHeader>

      {view === 'week' && (
        <section aria-label="7 хоногийн самбар" className="mb-6">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h2 className="font-display text-lg font-bold text-head">
              {formatDay(weekStart)} – {formatDay(addDays(weekStart, 6))}
            </h2>
            <span className="text-sm text-muted">
              · {weekTasks.filter((t) => t.status !== 'done').length} ажил, {weekTasks.filter((t) => t.kind === 'exam').length} шалгалт
            </span>
            <div className="ml-auto flex items-center gap-1">
              <button type="button" className="btn-icon h-9 w-9" aria-label="Өмнөх 7 хоног" onClick={() => setWeekStart((w) => addDays(w, -7))}>
                <ChevronLeft size={18} />
              </button>
              <button type="button" className="btn btn-outline h-9 px-3 text-[13px]" onClick={() => setWeekStart(startOfWeek(new Date()))}>
                Энэ 7 хоног
              </button>
              <button type="button" className="btn-icon h-9 w-9" aria-label="Дараах 7 хоног" onClick={() => setWeekStart((w) => addDays(w, 7))}>
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
          <WeekBoard days={week} onToggle={toggle} onOpen={(t) => setForm({ open: true, task: t })} />
          <p className="mt-2 text-xs text-muted">Багана бүрийн дээд хэсэгт семестрийн хичээлийн хуваарь, доор нь тухайн өдөр хугацаа нь дуусах ажлууд. Карт дээр дарж засна, ✓ дарж дууссан болгоно.</p>
        </section>
      )}

      <div className={`flex flex-wrap items-start gap-6 ${view === 'week' ? 'hidden' : ''}`}>
        <section aria-label="Сарын хуанли" className="card min-w-0 flex-[3_1_520px] p-4 sm:p-5">
          <div className="mb-3 flex items-center gap-2">
            <h2 className="font-display text-lg font-bold text-head">
              {month.getFullYear()} оны {MONTHS[month.getMonth()]}
            </h2>
            <div className="ml-auto flex items-center gap-1">
              <button type="button" className="btn-icon h-9 w-9" aria-label="Өмнөх сар" onClick={() => shift(-1)}>
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                className="btn btn-outline h-9 px-3 text-[13px]"
                onClick={() => {
                  setMonth(startOfMonth(new Date()));
                  setSelected(new Date());
                }}
              >
                Өнөөдөр
              </button>
              <button type="button" className="btn-icon h-9 w-9" aria-label="Дараах сар" onClick={() => shift(1)}>
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted">
            {WEEKDAYS_SHORT.map((w) => (
              <span key={w} className="py-1.5">
                {w}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {days.map((d) => {
              const inMonth = d.getMonth() === month.getMonth();
              const ts = tasksOn(d);
              const isSel = isSameDay(d, selected);
              const isToday = isSameDay(d, today);
              return (
                <button
                  key={d.toISOString()}
                  type="button"
                  aria-pressed={isSel}
                  aria-label={`${formatLong(d)}${ts.length ? `, ${ts.length} ажил` : ''}`}
                  onClick={() => setSelected(d)}
                  className={`flex min-h-[64px] flex-col items-stretch gap-1 rounded-[10px] border p-1.5 text-left sm:min-h-[92px] ${isSel ? 'border-accent bg-accent-soft' : 'border-transparent hover:bg-raised'} ${inMonth ? '' : 'opacity-45'}`}
                >
                  <span className={`grid h-6 w-6 place-items-center rounded-full text-xs font-semibold ${isToday ? 'bg-accent text-on-accent' : 'text-head'}`}>{d.getDate()}</span>
                  <span className="hidden flex-col gap-0.5 sm:flex">
                    {ts.slice(0, 2).map((t) => (
                      <span
                        key={t.id}
                        className={`truncate rounded px-1.5 py-0.5 text-[11px] ${t.status === 'done' ? 'text-muted line-through' : 'text-head'}`}
                        style={{ background: `color-mix(in srgb, ${courseColor(byId(t.course_id)?.color)} 18%, transparent)` }}
                      >
                        {t.title}
                      </span>
                    ))}
                    {ts.length > 2 && <span className="px-1 text-[11px] text-muted">+{ts.length - 2}</span>}
                  </span>
                  {ts.length > 0 && (
                    <span className="flex gap-0.5 sm:hidden" aria-hidden="true">
                      {ts.slice(0, 3).map((t) => (
                        <CourseDot key={t.id} course={byId(t.course_id)} size={5} />
                      ))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="cal-day" className="card min-w-0 flex-[1_1_280px] px-5 py-5">
          <h2 id="cal-day" className="section-title">
            {formatLong(selected)}
          </h2>
          <div className="eyebrow mb-1 mt-4">Хичээл</div>
          {selSlots.length === 0 ? (
            <p className="py-2 text-sm text-muted">Хичээлгүй өдөр</p>
          ) : (
            selSlots.map((s) => {
              const c = byId(s.course_id);
              return (
                <div key={s.id} className="flex items-center gap-3 border-b border-line2 py-2.5 last:border-0">
                  <span className="w-12 text-xs tabular-nums text-muted">{shortTime(s.start_time)}</span>
                  <CourseDot course={c} size={8} />
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-head">{c?.name}</span>
                  <span className="text-xs text-muted">{s.kind}</span>
                </div>
              );
            })
          )}
          <div className="eyebrow mb-1 mt-5">Ажил</div>
          {selTasks.length === 0 ? (
            <Empty
              title="Энэ өдөр ажил алга"
              action={
                <button type="button" className="btn btn-outline" onClick={() => setForm({ open: true, task: null })}>
                  <Plus size={15} /> Энэ өдөрт нэмэх
                </button>
              }
            />
          ) : (
            selTasks.map((t) => <TaskRow key={t.id} task={{ ...t, done: t.status === 'done' }} course={byId(t.course_id)} onToggle={(d) => toggle(t, d)} onOpen={() => setForm({ open: true, task: t })} />)
          )}
        </section>
      </div>

      <TaskForm
        open={form.open}
        task={form.task}
        courses={courses}
        defaultDue={defaultDue}
        onClose={() => setForm({ open: false, task: null })}
        onSaved={() => {
          void load();
          void loadWeek();
        }}
      />
      <WallpaperModal open={wallpaper} onClose={() => setWallpaper(false)} days={week} />
    </div>
  );
}
