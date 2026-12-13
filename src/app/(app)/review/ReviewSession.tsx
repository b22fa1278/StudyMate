'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { mnError } from '@/lib/hooks';
import { BOX_DAYS, BOX_LABELS } from '@/lib/flashcards';
import type { Flashcard } from '@/lib/types';
import { useApp } from '@/components/app-context';

/**
 * Давтлагын горим: картыг эргүүлж хариултыг харна, «Мэдэж байна» / «Мартсан» сонгоно.
 * Гар: Space/Enter — эргүүлэх, 1 — мартсан, 2 — мэдэж байна, Esc — гарах.
 * Хариулт бүрийг review_card() RPC-ээр серверт бүртгэнэ (хайрцаг, дараагийн огноог сервер тооцно).
 */
export default function ReviewSession({ cards, courseName, onExit }: { cards: Flashcard[]; courseName: (id: string | null) => string | null; onExit: () => void }) {
  const supabase = createClient();
  const { toast } = useApp();
  const [queue, setQueue] = useState(cards);
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stats, setStats] = useState({ right: 0, wrong: 0 });

  const card = queue[i];
  const done = i >= queue.length;

  const answer = useCallback(
    async (correct: boolean) => {
      if (!card || busy || !flipped) return;
      setBusy(true);
      const { error } = await supabase.rpc('review_card', { p_card: card.id, p_correct: correct });
      setBusy(false);
      if (error) return toast(mnError(error), 'error');
      setStats((s) => (correct ? { ...s, right: s.right + 1 } : { ...s, wrong: s.wrong + 1 }));
      // Мартсан картыг энэ давтлагын төгсгөлд дахин нэг харуулна
      if (!correct && !queue.slice(i + 1).some((c) => c.id === card.id)) setQueue((q) => [...q, { ...card, box: 1 }]);
      setFlipped(false);
      setI((n) => n + 1);
    },
    [card, busy, flipped, supabase, toast, queue, i],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === 'Escape') onExit();
      else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (!done) setFlipped((f) => !f);
      } else if (e.key === '1') void answer(false);
      else if (e.key === '2') void answer(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [answer, onExit, done]);

  const total = stats.right + stats.wrong;

  if (done)
    return (
      <div className="relative mx-auto max-w-md overflow-hidden pt-10 text-center">
        {Array.from({ length: 16 }, (_, k) => (
          <span key={k} aria-hidden="true" className="confetti-bit" style={{ top: '18%', background: ['var(--accent)', 'var(--c-amber)', 'var(--c-pink)', 'var(--c-blue)'][k % 4], ['--dx' as string]: `${(k - 8) * 20}px`, animationDelay: `${(k % 4) * 70}ms` }} />
        ))}
        <div className="anim-pop mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-accent text-on-accent">
          <Check size={32} aria-hidden="true" />
        </div>
        <h1 className="h1">Давтлага дууслаа!</h1>
        <p className="mt-2 text-soft">
          {total} хариултаас {stats.right} нь зөв ({total ? Math.round((stats.right / total) * 100) : 0}%).
        </p>
        <p className="mt-1 text-sm text-muted">Зөв хариулсан картууд дараагийн хайрцаг руу шилжиж, илүү урт хугацааны дараа дахин гарна.</p>
        <button type="button" className="btn btn-primary mt-6" onClick={onExit}>
          Буцах
        </button>
      </div>
    );

  const nextDaysRight = BOX_DAYS[Math.min(card.box, 4)];

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-5 flex items-center gap-3">
        <button type="button" className="btn-icon h-9 w-9" aria-label="Давтлагаас гарах" onClick={onExit}>
          <X size={18} />
        </button>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-raised" role="progressbar" aria-valuemin={0} aria-valuemax={queue.length} aria-valuenow={i}>
          <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${(i / queue.length) * 100}%` }} />
        </div>
        <span className="text-sm tabular-nums text-muted">
          {i + 1}/{queue.length}
        </span>
      </div>

      <button
        type="button"
        onClick={() => setFlipped((f) => !f)}
        className={`flip block h-[320px] w-full text-left ${flipped ? 'flip-on' : ''}`}
        aria-label={flipped ? 'Асуулт руу эргүүлэх' : 'Хариултыг харах'}
      >
        <div className="flip-inner">
          <div className="flip-face card flex flex-col p-7">
            <div className="flex items-center gap-2 text-xs text-muted">
              <span>{courseName(card.course_id) ?? 'Хичээлгүй'}</span>
              <span className="ml-auto rounded-full bg-chip px-2 py-0.5">{BOX_LABELS[card.box - 1]}</span>
            </div>
            <div className="flex flex-1 items-center justify-center text-center font-display text-2xl font-bold text-head">{card.front}</div>
            <div className="text-center text-xs text-muted">Дарж эсвэл Space товчоор эргүүлнэ</div>
          </div>
          <div className="flip-face flip-back card flex flex-col border-accent-line p-7">
            <div className="eyebrow text-accent">Хариулт</div>
            <div className="flex flex-1 items-center justify-center overflow-y-auto whitespace-pre-wrap text-center text-lg text-head">{card.back}</div>
          </div>
        </div>
      </button>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <button type="button" className="btn btn-danger h-14 flex-col gap-0" disabled={!flipped || busy} onClick={() => void answer(false)}>
          <span className="flex items-center gap-1.5">
            <RotateCcw size={15} /> Мартсан
          </span>
          <span className="text-[11px] font-normal opacity-75">1 · дахин эхнээс</span>
        </button>
        <button type="button" className="btn btn-primary h-14 flex-col gap-0" disabled={!flipped || busy} onClick={() => void answer(true)}>
          <span className="flex items-center gap-1.5">
            <Check size={15} /> Мэдэж байна
          </span>
          <span className="text-[11px] font-normal opacity-75">2 · {nextDaysRight} өдрийн дараа</span>
        </button>
      </div>
      {!flipped && <p className="mt-3 text-center text-xs text-muted">Эхлээд өөрөө санаж үзээд, дараа нь эргүүлж шалгаарай.</p>}
    </div>
  );
}
