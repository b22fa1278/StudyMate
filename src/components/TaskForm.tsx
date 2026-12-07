'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { mnError } from '@/lib/hooks';
import { pad, REMINDER_OPTIONS } from '@/lib/date';
import { PRIORITIES, TASK_KINDS, type Course, type Task, type TaskKind } from '@/lib/types';
import { useApp } from './app-context';
import { Modal } from './ui';

type Draft = {
  title: string;
  course_id: string;
  kind: TaskKind;
  priority: 1 | 2 | 3;
  date: string;
  time: string;
  reminder_offsets: number[];
  description: string;
};

const toDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** Ажил нэмэх / засах (FR-03, FR-04, FR-06) */
export default function TaskForm({
  open,
  onClose,
  task,
  courses,
  defaultDue,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  task?: Task | null;
  courses: Course[];
  defaultDue?: Date;
  onSaved: () => void;
}) {
  const { profile, toast } = useApp();
  const supabase = createClient();
  const [d, setD] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (task) {
      const due = task.due_at ? new Date(task.due_at) : null;
      setD({
        title: task.title,
        course_id: task.course_id ?? '',
        kind: task.kind,
        priority: task.priority,
        date: due ? toDate(due) : '',
        time: due ? toTime(due) : '',
        reminder_offsets: task.reminder_offsets ?? [],
        description: task.description ?? '',
      });
    } else {
      const due = defaultDue ?? null;
      setD({
        title: '',
        course_id: '',
        kind: 'assignment',
        priority: 2,
        date: due ? toDate(due) : '',
        time: due ? '23:59' : '',
        reminder_offsets: profile.default_reminders ?? [],
        description: '',
      });
    }
  }, [open, task, defaultDue, profile.default_reminders]);

  if (!d) return null;
  const set = (patch: Partial<Draft>) => setD({ ...d, ...patch });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!d || !d.title.trim()) return;
    setBusy(true);
    const due = d.date ? new Date(`${d.date}T${d.time || '23:59'}`) : null;
    const row = {
      title: d.title.trim(),
      course_id: d.course_id || null,
      kind: d.kind,
      priority: d.priority,
      due_at: due ? due.toISOString() : null,
      reminder_offsets: due ? d.reminder_offsets : [],
      description: d.description.trim() || null,
    };
    const { error } = task ? await supabase.from('tasks').update(row).eq('id', task.id) : await supabase.from('tasks').insert(row);
    setBusy(false);
    if (error) return toast(mnError(error), 'error');
    toast(task ? 'Ажил шинэчлэгдлээ' : 'Шинэ ажил нэмэгдлээ');
    onSaved();
    onClose();
  }

  async function remove() {
    if (!task || !window.confirm(`«${task.title}» ажлыг устгах уу?`)) return;
    setBusy(true);
    const { error } = await supabase.from('tasks').delete().eq('id', task.id);
    setBusy(false);
    if (error) return toast(mnError(error), 'error');
    toast('Ажил устгагдлаа');
    onSaved();
    onClose();
  }

  const toggleReminder = (m: number) =>
    set({ reminder_offsets: d.reminder_offsets.includes(m) ? d.reminder_offsets.filter((x) => x !== m) : [...d.reminder_offsets, m].sort((a, b) => b - a) });

  return (
    <Modal open={open} onClose={onClose} title={task ? 'Ажил засах' : 'Шинэ ажил'}>
      <form onSubmit={save} className="flex flex-col gap-4">
        <label className="label">
          Нэр
          <input className="input" value={d.title} onChange={(e) => set({ title: e.target.value })} required maxLength={200} placeholder="Жишээ нь: Бие даалт 2 бичих" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="label">
            Хичээл
            <select className="input" value={d.course_id} onChange={(e) => set({ course_id: e.target.value })}>
              <option value="">— Хичээлгүй —</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="label">
            Эрэмбэ
            <select className="input" value={d.priority} onChange={(e) => set({ priority: Number(e.target.value) as 1 | 2 | 3 })}>
              {PRIORITIES.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="label">
          Төрөл
          <div className="flex flex-wrap gap-1.5">
            {TASK_KINDS.map((k) => (
              <button key={k.value} type="button" aria-pressed={d.kind === k.value} onClick={() => set({ kind: k.value })} className={`chip ${d.kind === k.value ? 'chip-on' : 'chip-off'}`}>
                {k.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="label">
            Огноо
            <input className="input" type="date" value={d.date} onChange={(e) => set({ date: e.target.value })} />
          </label>
          <label className="label">
            Цаг
            <input className="input" type="time" value={d.time} onChange={(e) => set({ time: e.target.value })} disabled={!d.date} />
          </label>
        </div>
        {d.date && (
          <div className="label">
            Сануулга
            <div className="flex flex-wrap gap-1.5">
              {REMINDER_OPTIONS.map((r) => {
                const on = d.reminder_offsets.includes(r.minutes);
                return (
                  <button key={r.minutes} type="button" aria-pressed={on} onClick={() => toggleReminder(r.minutes)} className={`chip ${on ? 'chip-on' : 'chip-off'}`}>
                    {r.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <label className="label">
          Тайлбар
          <textarea className="textarea" rows={3} value={d.description} onChange={(e) => set({ description: e.target.value })} placeholder="Шаардлага, холбоос, тэмдэглэл…" />
        </label>
        <div className="mt-1 flex gap-2.5">
          <button type="submit" disabled={busy} className="btn btn-primary flex-1">
            {busy ? 'Хадгалж байна…' : 'Хадгалах'}
          </button>
          {task && (
            <button type="button" disabled={busy} onClick={remove} className="btn btn-danger">
              Устгах
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}
