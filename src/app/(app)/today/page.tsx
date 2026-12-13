'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Layers, Plus } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { mnError, useCourses } from '@/lib/hooks';
import { addDays, endOfDay, fmtMinutes, formatLong, isoWeekday, mnWeekdayIndex, shortTime, startOfDay, startOfWeek, WEEKDAYS_SHORT, dueLabel } from '@/lib/date';
import type { FocusSession, Slot, Task } from '@/lib/types';
import { useApp } from '@/components/app-context';
import TaskForm from '@/components/TaskForm';
import TaskRow from '@/components/TaskRow';
import { CourseDot, Empty, Spinner } from '@/components/ui';
import WorkloadHeatmap from '@/components/WorkloadHeatmap';

type Item = {
  id: string;
  source: 'task' | 'group';
  title: string;
  due_at: string | null;
  priority: 1 | 2 | 3;
  kind: Task['kind'];
  done: boolean;
  course_id: string | null;
  extra?: string;
  task?: Task;
};
type GroupTaskRow = { id: string; title: string; due_at: string | null; status: string; group_id: string; groups: { name: string } | null };

export default function TodayPage() {
  const supabase = createClient();
  const { user, toast } = useApp();
  const { courses, byId } = useCourses();
  const [items, setItems] = useState<Item[]>([]);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [focus, setFocus] = useState<FocusSession[]>([]);
  const [week, setWeek] = useState({ done: 0, total: 0 });
  const [dueCards, setDueCards] = useState<number | null>(null);
  const [heatKey, setHeatKey] = useState(0); // ажил өөрчлөгдөхөд ачааллын зургийг шинэчилнэ
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'today' | 'week' | 'overdue'>('today');
  const [form, setForm] = useState<{ open: boolean; task: Task | null }>({ open: false, task: null });

  const load = useCallback(async () => {
    const now = new Date();
    const dayStart = startOfDay(now).toISOString();
    const wk = startOfWeek(now);
    const [t, g, s, f, w, fc] = await Promise.all([
      supabase.from('tasks').select('*').or(`status.eq.todo,completed_at.gte.${dayStart}`).order('due_at', { ascending: true, nullsFirst: false }),
      supabase.from('group_tasks').select('id, title, due_at, status, group_id, groups(name)').eq('assignee_id', user.id).or(`status.neq.done,completed_at.gte.${dayStart}`),
      supabase.from('schedule_slots').select('*').eq('weekday', isoWeekday(now)).order('start_time'),
      supabase.from('focus_sessions').select('*').gte('started_at', wk.toISOString()),
      supabase.from('tasks').select('status').gte('due_at', wk.toISOString()).lt('due_at', addDays(wk, 7).toISOString()),
      supabase.from('flashcards').select('id', { count: 'exact', head: true }).lte('due_at', now.toISOString()),
    ]);
    setDueCards(fc.count ?? 0);
    setHeatKey((k) => k + 1);
    if (t.error) toast(mnError(t.error), 'error');
    const tasks: Item[] = ((t.data ?? []) as Task[]).map((x) => ({
      id: x.id, source: 'task', title: x.title, due_at: x.due_at, priority: x.priority, kind: x.kind, done: x.status === 'done', course_id: x.course_id, task: x,
    }));
    const groups: Item[] = ((g.data ?? []) as unknown as GroupTaskRow[]).map((x) => ({
      id: x.id, source: 'group', title: x.title, due_at: x.due_at, priority: 2, kind: 'assignment', done: x.status === 'done', course_id: null, extra: `${x.groups?.name ?? 'Бүлэг'} · Бүлгийн ажил`,
    }));
    setItems([...tasks, ...groups]);
    setSlots((s.data ?? []) as Slot[]);
    setFocus((f.data ?? []) as FocusSession[]);
    const ws = (w.data ?? []) as { status: string }[];
    setWeek({ done: ws.filter((x) => x.status === 'done').length, total: ws.length });
    setLoading(false);
  }, [supabase, user.id, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggle(it: Item, done: boolean) {
    setItems((xs) => xs.map((x) => (x.id === it.id ? { ...x, done } : x)));
    const res =
      it.source === 'task'
        ? await supabase.from('tasks').update({ status: done ? 'done' : 'todo' }).eq('id', it.id)
        : await supabase.from('group_tasks').update({ status: done ? 'done' : 'todo' }).eq('id', it.id);
    if (res.error) {
      toast(mnError(res.error), 'error');
      void load();
    } else if (done) toast('Сайн байна! Ажил дууслаа.');
  }

  const now = new Date();
  const groupsByTab = useMemo(() => {
    const end = endOfDay(now);
    const weekEnd = addDays(end, 7);
    const overdue = items.filter((x) => !x.done && x.due_at && new Date(x.due_at) < now);
    const today = items.filter((x) => (x.due_at ? new Date(x.due_at) >= now && new Date(x.due_at) <= end : !x.done) || (x.done && (!x.due_at || new Date(x.due_at) <= end)));
    const week = items.filter((x) => !x.done && x.due_at && new Date(x.due_at) > end && new Date(x.due_at) <= weekEnd);
    return { today, week, overdue };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  const next = useMemo(() => {
    const open = items.filter((x) => !x.done && x.due_at).sort((a, b) => +new Date(a.due_at!) - +new Date(b.due_at!));
    return open[0] ?? items.find((x) => !x.done) ?? null;
  }, [items]);

  const focusByDay = useMemo(() => {
    const arr = Array(7).fill(0) as number[];
    focus.forEach((f) => (arr[mnWeekdayIndex(new Date(f.started_at))] += f.duration_min));
    return arr;
  }, [focus]);
  const focusTotal = focusByDay.reduce((a, b) => a + b, 0);
  const maxBar = Math.max(30, ...focusByDay);
  const list = groupsByTab[tab];
  const todayIdx = mnWeekdayIndex(now);

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h1 className="h1">Өнөөдөр</h1>
          <div className="text-sm text-muted">{formatLong(now)}</div>
        </div>
        <button type="button" className="btn btn-accent" onClick={() => setForm({ open: true, task: null })}>
          <Plus size={16} /> Шинэ ажил
        </button>
      </div>

      <section aria-label="Дараагийн алхам" className="mb-6 flex flex-wrap items-center gap-6 rounded-2xl border border-accent-line bg-hero px-6 py-6 sm:px-7">
        <div className="min-w-[240px] flex-1">
          <div className="text-xs font-semibold uppercase tracking-[0.08em] text-accent">Дараагийн алхам</div>
          {next ? (
            <>
              <div className="mt-1.5 font-display text-2xl font-bold text-head">{next.title}</div>
              <div className="text-sm text-soft">
                {[byId(next.course_id)?.name ?? next.extra, next.due_at ? null : 'хугацаагүй'].filter(Boolean).join(' · ')}
                {next.due_at && (
                  <>
                    {' · хугацаа '}
                    <span className={dueLabel(next.due_at).tone === 'overdue' || dueLabel(next.due_at).text.startsWith('Өнөөдөр') ? 'font-semibold text-danger' : ''}>{dueLabel(next.due_at).text}</span>
                  </>
                )}
              </div>
            </>
          ) : (
            <div className="mt-1.5 font-display text-xl font-bold text-head">{loading ? '…' : 'Хийх ажил алга — сайхан амраарай!'}</div>
          )}
        </div>
        <div className="flex items-center gap-5">
          <div className="font-display text-5xl font-bold tabular-nums text-head sm:text-[56px]">25:00</div>
          <Link
            href={next && next.source === 'task' ? `/focus?task=${next.id}${next.course_id ? `&course=${next.course_id}` : ''}` : '/focus'}
            className="btn btn-primary h-[52px] rounded-xl px-6 text-base"
          >
            Төвлөрч эхлэх
          </Link>
        </div>
      </section>

      <div className="flex flex-wrap items-start gap-6">
        <section aria-labelledby="t-tasks" className="card min-w-0 flex-[3_1_380px] px-5 py-5">
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <h2 id="t-tasks" className="section-title mr-auto">
              Хийх ажил
            </h2>
            {(
              [
                ['today', 'Өнөөдөр', groupsByTab.today.filter((x) => !x.done).length],
                ['week', '7 хоног', groupsByTab.week.length],
                ['overdue', 'Хоцорсон', groupsByTab.overdue.length],
              ] as const
            ).map(([key, label, count]) => (
              <button
                key={key}
                type="button"
                aria-pressed={tab === key}
                onClick={() => setTab(key)}
                className={`rounded-lg px-3 py-1.5 text-[13px] ${tab === key ? 'bg-chip font-semibold text-head' : key === 'overdue' && count > 0 ? 'text-danger' : 'text-soft hover:text-head'}`}
              >
                {label} {count}
              </button>
            ))}
          </div>
          {loading ? (
            <Spinner />
          ) : list.length === 0 ? (
            <Empty
              title={tab === 'overdue' ? 'Хоцорсон ажил алга' : 'Энд ажил алга'}
              text={tab === 'today' ? 'Шинэ ажил нэмж, хугацаа, сануулгаа тохируулаарай.' : undefined}
              action={
                tab !== 'overdue' && (
                  <button type="button" className="btn btn-outline" onClick={() => setForm({ open: true, task: null })}>
                    <Plus size={15} /> Ажил нэмэх
                  </button>
                )
              }
            />
          ) : (
            list.map((it) => (
              <TaskRow
                key={it.source + it.id}
                task={it}
                course={byId(it.course_id)}
                extra={it.extra}
                onToggle={(d) => toggle(it, d)}
                onOpen={it.task ? () => setForm({ open: true, task: it.task! }) : undefined}
              />
            ))
          )}
        </section>

        <div className="flex min-w-0 flex-[2_1_280px] flex-col gap-6">
          <Link href="/review" className="card flex items-center gap-4 px-5 py-4 transition hover:border-accent-line">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
              <Layers size={20} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-head">{dueCards ? `Өнөөдөр давтах ${dueCards} карт` : 'Давтлага'}</span>
              <span className="block text-xs text-muted">{dueCards ? '5 минут давтахад л цээжинд үлдэнэ' : dueCards === 0 ? 'Өнөөдрийн давтлага дууссан ✓' : 'Ачаалж байна…'}</span>
            </span>
            {!!dueCards && <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-on-accent">{dueCards}</span>}
          </Link>

          <section aria-labelledby="t-classes" className="card px-5 py-5">
            <div className="mb-2 flex items-center">
              <h2 id="t-classes" className="section-title mr-auto">
                Өнөөдрийн хичээл
              </h2>
              <Link href="/schedule" className="text-xs text-muted hover:text-head">
                Хуваарь →
              </Link>
            </div>
            {slots.length === 0 ? (
              <p className="py-3 text-sm text-muted">{loading ? 'Ачаалж байна…' : 'Өнөөдөр хичээлгүй.'}</p>
            ) : (
              slots.map((s) => {
                const c = byId(s.course_id);
                return (
                  <div key={s.id} className="flex items-center gap-3 py-2">
                    <span className="w-[86px] text-sm tabular-nums text-muted">
                      {shortTime(s.start_time)}–{shortTime(s.end_time)}
                    </span>
                    <CourseDot course={c} />
                    <span className="min-w-0 flex-1 truncate text-sm text-head">
                      {c?.name ?? 'Хичээл'} <span className="text-muted">· {[s.kind, c?.room].filter(Boolean).join(' · ')}</span>
                    </span>
                  </div>
                );
              })
            )}
          </section>

          <section aria-labelledby="t-week" className="card px-5 py-5">
            <div className="flex items-baseline">
              <h2 id="t-week" className="section-title mr-auto">
                Энэ 7 хоног
              </h2>
              <span className="text-sm font-semibold text-accent">{fmtMinutes(focusTotal)}</span>
            </div>
            <div className="mb-1.5 mt-4 flex h-16 items-end gap-2" aria-hidden="true">
              {focusByDay.map((m, i) => (
                <div key={i} className="flex-1 rounded" style={{ height: `${Math.max(4, Math.round((m / maxBar) * 64))}px`, background: i === todayIdx ? 'var(--accent)' : 'var(--accent-soft)' }} />
              ))}
            </div>
            <div className="flex gap-2 text-xs text-muted">
              {WEEKDAYS_SHORT.map((d, i) => (
                <span key={d} className={`flex-1 text-center ${i === todayIdx ? 'font-semibold text-head' : ''}`}>
                  {d}
                </span>
              ))}
            </div>
            <div className="mt-3 text-[13px] text-soft">
              {week.total ? `${week.done}/${week.total} ажил дууссан · ${Math.round((week.done / week.total) * 100)}%` : 'Энэ 7 хоногт хугацаатай ажил алга'}
            </div>
          </section>
        </div>
      </div>

      <div className="mt-6">
        <WorkloadHeatmap key={heatKey} userId={user.id} />
      </div>

      <TaskForm open={form.open} task={form.task} courses={courses} defaultDue={new Date()} onClose={() => setForm({ open: false, task: null })} onSaved={load} />
    </div>
  );
}
