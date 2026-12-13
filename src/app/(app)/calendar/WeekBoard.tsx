'use client';

import { Check } from 'lucide-react';
import type { WeekDay } from '@/lib/week';
import type { Task } from '@/lib/types';

const TILT = [-1.2, 1, -0.6, 1.2, -1, 0.6];

/**
 * Хуанлийн «7 хоног» харагдац: багана бүр нэг өдөр.
 * Дээр нь семестрийн хичээлийн хуваарь, доор нь хугацаатай ажлууд өнгөт карт хэлбэрээр.
 * Карт дээр дарахад дууссан/дуусаагүй болно.
 */
export default function WeekBoard({ days, onToggle, onOpen }: { days: WeekDay[]; onToggle: (t: Task, done: boolean) => void; onOpen: (t: Task) => void }) {
  return (
    <div className="card overflow-x-auto backdrop-blur-xl" style={{ background: 'color-mix(in srgb, var(--surface) 82%, transparent)' }}>
      <div className="grid min-w-[980px] grid-cols-7">
        {days.map((d, di) => (
          <div key={d.date.toISOString()} className={`min-w-0 px-3 pb-5 pt-4 ${di < 6 ? 'border-r border-line2' : ''} ${d.isToday ? 'bg-accent-soft' : ''}`}>
            <div className="mb-2.5 flex items-baseline gap-2">
              <span className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">{d.label}</span>
              <span className={`font-display text-2xl font-bold leading-none ${d.isToday ? 'rounded-lg bg-accent px-1.5 py-0.5 text-on-accent' : 'text-head'}`}>{d.date.getDate()}</span>
            </div>

            <div className="mb-3.5 flex flex-col gap-1">
              {d.classes.map((c) => (
                <div key={c.id} className="truncate rounded-lg bg-raised px-2 py-1.5 text-xs text-soft" style={{ boxShadow: `inset 3px 0 0 ${c.color}` }} title={`${c.time} ${c.name}${c.room ? ` · ${c.room}` : ''}`}>
                  <b className="font-semibold text-head">{c.time}</b> {c.name}
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-3">
              {d.tasks.map((t, i) => {
                const done = t.status === 'done';
                return (
                  <div
                    key={t.id}
                    className="relative rounded-[14px] p-3 shadow-[var(--shadow)] transition hover:!rotate-0 hover:-translate-y-0.5"
                    style={{ background: t.color, backgroundImage: 'linear-gradient(150deg, rgba(255,255,255,.3), transparent 55%)', transform: `rotate(${TILT[(di + i) % 6]}deg)`, opacity: done ? 0.55 : 1 }}
                  >
                    <button type="button" onClick={() => onOpen(t)} className="block w-full text-left">
                      <span className="block text-[11px] font-semibold text-black/60">{t.time}</span>
                      <span className={`mt-1 block text-sm font-bold leading-tight text-[#0e1014] ${done ? 'line-through' : ''}`}>{t.title}</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={done}
                      aria-label={done ? 'Дуусаагүй болгох' : 'Дууссан болгох'}
                      onClick={() => onToggle(t, !done)}
                      className={`absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full border border-black/25 ${done ? 'bg-black/70 text-white' : 'bg-white/40 text-transparent hover:text-black/50'}`}
                    >
                      <Check size={13} strokeWidth={3} />
                    </button>
                  </div>
                );
              })}
              {d.tasks.length === 0 && d.classes.length === 0 && <p className="py-2 text-xs text-muted">Чөлөөтэй өдөр</p>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
