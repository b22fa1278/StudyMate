'use client';

import { dueLabel } from '@/lib/date';
import { TASK_KINDS, type Course, type Task } from '@/lib/types';
import { CourseDot } from './ui';

/** Нэг ажлын мөр: дууссан тэмдэглэх, дарж засах */
export default function TaskRow({
  task,
  course,
  extra,
  onToggle,
  onOpen,
}: {
  task: Pick<Task, 'id' | 'title' | 'due_at' | 'priority' | 'kind'> & { done: boolean };
  course?: Course | null;
  extra?: string;
  onToggle: (done: boolean) => void;
  onOpen?: () => void;
}) {
  const due = dueLabel(task.due_at);
  const kind = TASK_KINDS.find((k) => k.value === task.kind)?.label;
  const meta = [course?.name, extra ?? kind].filter(Boolean).join(' · ');
  const dueColor = task.done ? 'text-muted' : due.tone === 'overdue' || (due.tone === 'soon' && due.text.startsWith('Өнөөдөр')) ? 'font-semibold text-danger' : 'text-muted';
  return (
    <div className="flex items-center gap-3 border-b border-line2 py-3 last:border-0">
      <input
        type="checkbox"
        checked={task.done}
        onChange={(e) => onToggle(e.target.checked)}
        aria-label={`${task.title} — дууссан`}
        className="h-[18px] w-[18px] shrink-0 cursor-pointer accent-[var(--accent)]"
      />
      <CourseDot course={course} />
      <button type="button" onClick={onOpen} disabled={!onOpen} className="min-w-0 flex-1 text-left disabled:cursor-default">
        <span className={`block truncate font-medium ${task.done ? 'text-muted line-through' : 'text-head'}`}>{task.title}</span>
        {meta && <span className="block truncate text-xs text-muted">{meta}</span>}
      </button>
      {task.priority === 1 && !task.done && <span className="rounded-md border border-danger px-1.5 text-[11px] font-bold text-danger">Өндөр</span>}
      <span className={`shrink-0 text-xs ${dueColor}`}>{task.due_at ? due.text : ''}</span>
    </div>
  );
}
