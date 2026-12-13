'use client';

import { useEffect, useMemo, useState } from 'react';
import { Flame } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { addDays, formatDay, startOfWeek, WEEKDAYS_SHORT } from '@/lib/date';
import type { TaskKind } from '@/lib/types';

const WEEKS = 8;
// Ажлын төрлөөр ачааллын жин: шалгалт хамгийн хүнд
const WEIGHT: Record<TaskKind | 'group', number> = { exam: 3, assignment: 2, group: 2, personal: 1 };
const KIND_LABEL: Record<TaskKind | 'group', string> = { exam: 'шалгалт', assignment: 'даалгавар', group: 'бүлгийн ажил', personal: 'хувийн ажил' };

type Due = { due: Date; kind: TaskKind | 'group'; title: string };

/**
 * Ачааллын дулааны зураг (StudyMate-ийн онцгой боломж).
 * Ирэх 8 долоо хоногийн дуусаагүй ажлыг өдөр бүрээр жинлэж (шалгалт=3, даалгавар=2, хувийн=1)
 * өнгөөр харуулна. Хамгийн ачаалалтай 7 хоногийг олж, хэзээнээс бэлдэж эхлэхийг санал болгоно.
 */
export default function WorkloadHeatmap({ userId }: { userId: string }) {
  const supabase = createClient();
  const [items, setItems] = useState<Due[] | null>(null);
  const start = useMemo(() => startOfWeek(new Date()), []);
  const end = useMemo(() => addDays(start, WEEKS * 7), [start]);

  useEffect(() => {
    Promise.all([
      supabase.from('tasks').select('title, kind, due_at').eq('status', 'todo').gte('due_at', start.toISOString()).lt('due_at', end.toISOString()),
      supabase.from('group_tasks').select('title, due_at').eq('assignee_id', userId).neq('status', 'done').gte('due_at', start.toISOString()).lt('due_at', end.toISOString()),
    ]).then(([t, g]) => {
      const a = ((t.data ?? []) as { title: string; kind: TaskKind; due_at: string }[]).map((x) => ({ due: new Date(x.due_at), kind: x.kind, title: x.title }));
      const b = ((g.data ?? []) as { title: string; due_at: string }[]).map((x) => ({ due: new Date(x.due_at), kind: 'group' as const, title: x.title }));
      setItems([...a, ...b]);
    });
  }, [supabase, userId, start, end]);

  const { cells, weekScore, busiest, max } = useMemo(() => {
    const cells: { date: Date; score: number; list: Due[] }[][] = Array.from({ length: WEEKS }, (_, w) =>
      Array.from({ length: 7 }, (_, d) => ({ date: addDays(start, w * 7 + d), score: 0, list: [] as Due[] })),
    );
    for (const it of items ?? []) {
      const idx = Math.floor((it.due.getTime() - start.getTime()) / 86_400_000);
      if (idx < 0 || idx >= WEEKS * 7) continue;
      const c = cells[Math.floor(idx / 7)][idx % 7];
      c.score += WEIGHT[it.kind];
      c.list.push(it);
    }
    const weekScore = cells.map((w) => w.reduce((s, c) => s + c.score, 0));
    const max = Math.max(1, ...cells.flat().map((c) => c.score));
    const top = weekScore.indexOf(Math.max(...weekScore));
    return { cells, weekScore, busiest: weekScore[top] > 0 ? top : -1, max };
  }, [items, start]);

  const avg = weekScore.reduce((a, b) => a + b, 0) / WEEKS;
  const heavy = (w: number) => weekScore[w] >= 6 && weekScore[w] >= avg * 1.5;

  let advice: string | null = null;
  if (busiest >= 0 && heavy(busiest)) {
    const list = cells[busiest].flatMap((c) => c.list);
    const counts = list.reduce<Record<string, number>>((m, x) => ((m[KIND_LABEL[x.kind]] = (m[KIND_LABEL[x.kind]] ?? 0) + 1), m), {});
    const what = Object.entries(counts).map(([k, n]) => `${n} ${k}`).join(', ');
    const lighter = busiest > 0 && weekScore[busiest - 1] < weekScore[busiest] / 2;
    advice = `${formatDay(cells[busiest][0].date)}-нд эхлэх 7 хоногт ${what} давхцаж байна.${lighter ? ' Өмнөх 7 хоног харьцангуй сул тул тэр үеэс бэлдэж эхлээрэй.' : ' Одооноос хэсэгчлэн эхлээрэй.'}`;
  }

  const color = (s: number) => (s === 0 ? 'var(--raised)' : s / max > 0.66 ? 'var(--danger)' : s / max > 0.33 ? 'var(--warn)' : 'var(--accent)');
  const opacity = (s: number) => (s === 0 ? 1 : 0.35 + 0.65 * Math.min(1, s / max));

  return (
    <section aria-labelledby="heat-title" className="card px-5 py-5">
      <div className="mb-3 flex items-center gap-2">
        <Flame size={16} className="text-accent" aria-hidden="true" />
        <h2 id="heat-title" className="section-title mr-auto">
          Ачааллын зураг
        </h2>
        <span className="text-xs text-muted">8 долоо хоног</span>
      </div>
      {items === null ? (
        <div className="h-[150px] animate-pulse rounded-xl bg-raised" />
      ) : (
        <>
          <div className="flex gap-1.5">
            <div className="flex flex-col gap-1 pt-0 text-[10px] text-muted" aria-hidden="true">
              {WEEKDAYS_SHORT.map((d) => (
                <span key={d} className="flex h-[14px] items-center">
                  {d}
                </span>
              ))}
            </div>
            <div className="grid flex-1 grid-cols-8 gap-1">
              {cells.map((week, w) => (
                <div key={w} className={`flex flex-col gap-1 rounded-md ${heavy(w) ? 'outline outline-1 outline-offset-2 outline-[color:var(--danger)]' : ''}`}>
                  {week.map((c) => (
                    <span
                      key={c.date.toISOString()}
                      title={`${formatDay(c.date)}: ${c.list.length ? c.list.map((x) => x.title).join(', ') : 'ажилгүй'}`}
                      className="h-[14px] rounded-[3px]"
                      style={{ background: color(c.score), opacity: opacity(c.score) }}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
          <div className="mt-2 grid grid-cols-8 gap-1 pl-[22px] text-center text-[10px] text-muted">
            {cells.map((w, i) => (
              <span key={i}>{i === 0 ? 'Энэ' : `${w[0].date.getMonth() + 1}/${w[0].date.getDate()}`}</span>
            ))}
          </div>
          <p className={`mt-3 text-[13px] ${advice ? 'text-danger' : 'text-soft'}`} role="status">
            {advice ?? (items.length ? 'Ачаалал жигд байна — сайн төлөвлөжээ.' : 'Ирэх 8 долоо хоногт хугацаатай ажил алга.')}
          </p>
          <div className="mt-2 flex items-center gap-3 text-[11px] text-muted" aria-hidden="true">
            <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: 'var(--accent)' }} />бага</span>
            <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: 'var(--warn)' }} />дунд</span>
            <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: 'var(--danger)' }} />их</span>
            <span className="ml-auto">шалгалт = 3, даалгавар = 2, хувийн = 1 оноо</span>
          </div>
        </>
      )}
    </section>
  );
}
