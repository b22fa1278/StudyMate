'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { mnError, useCourses } from '@/lib/hooks';
import { addDays, endOfDay } from '@/lib/date';
import { TASK_KINDS, type Task, type TaskKind } from '@/lib/types';
import { useApp } from '@/components/app-context';
import TaskForm from '@/components/TaskForm';
import TaskRow from '@/components/TaskRow';
import { Empty, PageHeader, Spinner } from '@/components/ui';

type Status = 'todo' | 'done' | 'all';

/** FR-03/04/05: ажлын жагсаалт, шүүлтүүр, бүлэглэлт */
export default function TasksPage() {
  const supabase = createClient();
  const { toast } = useApp();
  const { courses, byId } = useCourses();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<Status>('todo');
  const [course, setCourse] = useState<string>('all');
  const [kind, setKind] = useState<TaskKind | 'all'>('all');
  const [q, setQ] = useState('');
  const [form, setForm] = useState<{ open: boolean; task: Task | null }>({ open: false, task: null });

  const load = useCallback(async () => {
    let query = supabase.from('tasks').select('*').order('due_at', { ascending: true, nullsFirst: false }).limit(500);
    if (status !== 'all') query = query.eq('status', status);
    const { data, error } = await query;
    if (error) toast(mnError(error), 'error');
    setTasks((data ?? []) as Task[]);
    setLoading(false);
  }, [supabase, status, toast]);
  useEffect(() => {
    void load();
  }, [load]);

  async function toggle(t: Task, done: boolean) {
    setTasks((xs) => xs.map((x) => (x.id === t.id ? { ...x, status: done ? 'done' : 'todo' } : x)));
    const { error } = await supabase.from('tasks').update({ status: done ? 'done' : 'todo' }).eq('id', t.id);
    if (error) {
      toast(mnError(error), 'error');
      void load();
    }
  }

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return tasks.filter(
      (t) =>
        (course === 'all' || (course === 'none' ? !t.course_id : t.course_id === course)) &&
        (kind === 'all' || t.kind === kind) &&
        (!term || t.title.toLowerCase().includes(term) || (t.description ?? '').toLowerCase().includes(term)),
    );
  }, [tasks, course, kind, q]);

  const sections = useMemo(() => {
    if (status === 'done') {
      const sorted = [...filtered].sort((a, b) => +new Date(b.completed_at ?? b.created_at) - +new Date(a.completed_at ?? a.created_at));
      return [{ key: 'done', title: 'Дууссан', items: sorted }];
    }
    const now = new Date();
    const eod = endOfDay(now);
    const eow = addDays(eod, 7);
    const b: Record<string, Task[]> = { overdue: [], today: [], week: [], later: [], none: [], done: [] };
    filtered.forEach((t) => {
      if (t.status === 'done') return b.done.push(t);
      if (!t.due_at) return b.none.push(t);
      const d = new Date(t.due_at);
      if (d < now) b.overdue.push(t);
      else if (d <= eod) b.today.push(t);
      else if (d <= eow) b.week.push(t);
      else b.later.push(t);
    });
    return [
      { key: 'overdue', title: 'Хоцорсон', items: b.overdue },
      { key: 'today', title: 'Өнөөдөр', items: b.today },
      { key: 'week', title: 'Ирэх 7 хоногт', items: b.week },
      { key: 'later', title: 'Хожим', items: b.later },
      { key: 'none', title: 'Хугацаагүй', items: b.none },
      { key: 'done', title: 'Дууссан', items: b.done },
    ].filter((s) => s.items.length);
  }, [filtered, status]);

  const openCount = tasks.filter((t) => t.status === 'todo').length;

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Хийх ажил" sub={status === 'todo' ? `${openCount} нээлттэй ажил` : undefined}>
        <button type="button" className="btn btn-accent" onClick={() => setForm({ open: true, task: null })}>
          <Plus size={16} /> Шинэ ажил
        </button>
      </PageHeader>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="seg" role="group" aria-label="Төлөв">
          {(
            [
              ['todo', 'Хийх'],
              ['done', 'Дууссан'],
              ['all', 'Бүгд'],
            ] as const
          ).map(([v, l]) => (
            <button key={v} type="button" aria-pressed={status === v} className={`seg-btn ${status === v ? 'seg-on' : ''}`} onClick={() => setStatus(v)}>
              {l}
            </button>
          ))}
        </div>
        <select aria-label="Хичээлээр шүүх" className="input w-auto min-w-[160px]" value={course} onChange={(e) => setCourse(e.target.value)}>
          <option value="all">Бүх хичээл</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
          <option value="none">Хичээлгүй</option>
        </select>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Төрөл">
          {[{ value: 'all' as const, label: 'Бүгд' }, ...TASK_KINDS].map((k) => (
            <button key={k.value} type="button" aria-pressed={kind === k.value} onClick={() => setKind(k.value)} className={`chip ${kind === k.value ? 'chip-on' : 'chip-off'}`}>
              {k.label}
            </button>
          ))}
        </div>
        <label className="relative ml-auto min-w-[180px] flex-1 sm:max-w-[240px]">
          <span className="sr-only">Хайх</span>
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input className="input pl-9" placeholder="Ажил хайх…" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>

      {loading ? (
        <Spinner />
      ) : sections.length === 0 ? (
        <div className="card">
          <Empty
            title={tasks.length ? 'Шүүлтүүрт тохирох ажил алга' : 'Одоогоор ажил алга'}
            text={tasks.length ? 'Шүүлтүүрээ өөрчилж үзээрэй.' : 'Даалгавар, шалгалт, хувийн ажлаа нэмээд хугацаа, сануулгаа тохируулаарай.'}
            action={
              <button type="button" className="btn btn-outline" onClick={() => setForm({ open: true, task: null })}>
                <Plus size={15} /> Ажил нэмэх
              </button>
            }
          />
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {sections.map((s) => (
            <section key={s.key} aria-labelledby={`ts-${s.key}`} className="card px-5 py-4">
              <h2 id={`ts-${s.key}`} className={`mb-1 text-sm font-bold ${s.key === 'overdue' ? 'text-danger' : 'text-head'}`}>
                {s.title} <span className="font-normal text-muted">· {s.items.length}</span>
              </h2>
              {s.items.map((t) => (
                <TaskRow key={t.id} task={{ ...t, done: t.status === 'done' }} course={byId(t.course_id)} onToggle={(d) => toggle(t, d)} onOpen={() => setForm({ open: true, task: t })} />
              ))}
            </section>
          ))}
        </div>
      )}

      <TaskForm open={form.open} task={form.task} courses={courses} onClose={() => setForm({ open: false, task: null })} onSaved={load} />
    </div>
  );
}
