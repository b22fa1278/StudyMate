'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Pause, Play, RotateCcw, Settings2, SkipForward, Square } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { mnError, useCourses } from '@/lib/hooks';
import { fmtMinutes, hm, pad, startOfDay } from '@/lib/date';
import type { FocusSession, Task } from '@/lib/types';
import { useApp } from '@/components/app-context';
import { notify } from '@/components/ReminderPoller';
import { CourseDot, Modal } from '@/components/ui';

type Phase = 'focus' | 'short' | 'long';
type Settings = { focus: number; short: number; long: number; autoStart: boolean };
const DEFAULTS: Settings = { focus: 25, short: 5, long: 15, autoStart: false };
const LABEL: Record<Phase, string> = { focus: 'Төвлөрөх', short: 'Богино завсарлага', long: 'Урт завсарлага' };
const KEY = 'sm-pomodoro';

function loadSettings(): Settings {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Settings> | null;
    return { ...DEFAULTS, ...(s ?? {}) };
  } catch {
    return DEFAULTS;
  }
}

/** FR-09: Pomodoro таймер — хугацааг Date-ээр тооцох тул таб нуугдсан ч зөв ажиллана */
export default function FocusClient({ initialTask, initialCourse }: { initialTask: string; initialCourse: string }) {
  const supabase = createClient();
  const { toast } = useApp();
  const { courses, byId } = useCourses();
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [phase, setPhase] = useState<Phase>('focus');
  const [remaining, setRemaining] = useState(DEFAULTS.focus * 60_000);
  const [endAt, setEndAt] = useState<number | null>(null);
  const [cycles, setCycles] = useState(0);
  const [courseId, setCourseId] = useState(initialCourse);
  const [taskId, setTaskId] = useState(initialTask);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [log, setLog] = useState<FocusSession[]>([]);
  const [showSettings, setShowSettings] = useState(false);
  const [askDone, setAskDone] = useState(false);
  const finishing = useRef(false);

  const total = settings[phase] * 60_000;
  const running = endAt !== null;

  useEffect(() => {
    const s = loadSettings();
    setSettings(s);
    setRemaining(s.focus * 60_000);
  }, []);

  const loadLog = useCallback(async () => {
    const { data } = await supabase.from('focus_sessions').select('*').gte('started_at', startOfDay().toISOString()).order('started_at', { ascending: false });
    setLog((data ?? []) as FocusSession[]);
  }, [supabase]);

  useEffect(() => {
    void loadLog();
    supabase
      .from('tasks')
      .select('*')
      .eq('status', 'todo')
      .order('due_at', { ascending: true, nullsFirst: false })
      .limit(100)
      .then(({ data }) => setTasks((data ?? []) as Task[]));
  }, [supabase, loadLog]);

  const switchPhase = useCallback(
    (p: Phase, autoStart: boolean) => {
      setPhase(p);
      const ms = settings[p] * 60_000;
      setRemaining(ms);
      setEndAt(autoStart ? Date.now() + ms : null);
    },
    [settings],
  );

  const logSession = useCallback(
    async (minutes: number, startedAt: Date) => {
      if (minutes < 1) return;
      const { error } = await supabase.from('focus_sessions').insert({ course_id: courseId || null, started_at: startedAt.toISOString(), duration_min: Math.min(180, Math.round(minutes)) });
      if (error) toast(mnError(error), 'error');
      void loadLog();
    },
    [supabase, courseId, toast, loadLog],
  );

  const complete = useCallback(async () => {
    if (finishing.current) return;
    finishing.current = true;
    if (phase === 'focus') {
      const n = cycles + 1;
      setCycles(n);
      await logSession(settings.focus, new Date(Date.now() - settings.focus * 60_000));
      void notify('Төвлөрөл дууслаа 🎉', n % 4 === 0 ? `${settings.long} минут урт завсарлага аваарай.` : `${settings.short} минут амраарай.`, 'pomodoro');
      toast(`${settings.focus} минут төвлөрлөө бүртгэгдлээ`);
      if (taskId) setAskDone(true);
      switchPhase(n % 4 === 0 ? 'long' : 'short', settings.autoStart);
    } else {
      void notify('Завсарлага дууслаа', 'Дараагийн төвлөрөлд бэлэн үү?', 'pomodoro');
      switchPhase('focus', settings.autoStart);
    }
    finishing.current = false;
  }, [phase, cycles, settings, logSession, toast, taskId, switchPhase]);

  // таймерын цохилт
  useEffect(() => {
    if (endAt === null) return;
    const tick = () => {
      const left = endAt - Date.now();
      if (left <= 0) {
        setRemaining(0);
        setEndAt(null);
        void complete();
      } else setRemaining(left);
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [endAt, complete]);

  const secs = Math.ceil(remaining / 1000);
  const clock = `${pad(Math.floor(secs / 60))}:${pad(secs % 60)}`;
  useEffect(() => {
    document.title = running ? `${clock} · ${LABEL[phase]} — StudyMate` : 'Төвлөрөх — StudyMate';
    return () => {
      document.title = 'StudyMate';
    };
  }, [clock, running, phase]);

  function start() {
    if ('Notification' in window && Notification.permission === 'default') void Notification.requestPermission();
    setEndAt(Date.now() + remaining);
  }
  function pause() {
    if (endAt) setRemaining(Math.max(0, endAt - Date.now()));
    setEndAt(null);
  }
  function reset() {
    setEndAt(null);
    setRemaining(total);
  }
  async function stopEarly() {
    const elapsed = (total - (endAt ? endAt - Date.now() : remaining)) / 60_000;
    setEndAt(null);
    if (phase === 'focus' && elapsed >= 1) {
      await logSession(elapsed, new Date(Date.now() - elapsed * 60_000));
      toast(`${Math.round(elapsed)} минут бүртгэгдлээ`);
    }
    switchPhase('focus', false);
  }
  async function markTaskDone() {
    setAskDone(false);
    const { error } = await supabase.from('tasks').update({ status: 'done' }).eq('id', taskId);
    if (error) return toast(mnError(error), 'error');
    setTasks((xs) => xs.filter((t) => t.id !== taskId));
    setTaskId('');
    toast('Ажил дууссанд тооцогдлоо');
  }

  function saveSettings(s: Settings) {
    setSettings(s);
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      /* хувийн горимд хадгалагдахгүй байж болно */
    }
    if (!running) setRemaining(s[phase] * 60_000);
    setShowSettings(false);
  }

  const todayMin = log.reduce((a, b) => a + b.duration_min, 0);
  const task = tasks.find((t) => t.id === taskId);
  const progress = 1 - remaining / total;
  const R = 130;
  const C = 2 * Math.PI * R;
  const perCourse = useMemo(() => {
    const m = new Map<string, number>();
    log.forEach((l) => m.set(l.course_id ?? '', (m.get(l.course_id ?? '') ?? 0) + l.duration_min));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [log]);

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-start gap-6">
        <section aria-label="Pomodoro таймер" className="card flex min-w-0 flex-[3_1_420px] flex-col items-center px-5 py-8 sm:py-10">
          <div className="seg mb-8" role="group" aria-label="Үе шат">
            {(['focus', 'short', 'long'] as Phase[]).map((p) => (
              <button key={p} type="button" aria-pressed={phase === p} disabled={running} className={`seg-btn ${phase === p ? 'seg-on' : ''}`} onClick={() => switchPhase(p, false)}>
                {LABEL[p]}
              </button>
            ))}
          </div>

          <div className="relative grid place-items-center" style={{ width: 300, maxWidth: '100%', aspectRatio: '1' }}>
            <svg viewBox="0 0 300 300" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
              <circle cx="150" cy="150" r={R} fill="none" stroke="var(--line)" strokeWidth="10" />
              <circle cx="150" cy="150" r={R} fill="none" stroke={phase === 'focus' ? 'var(--accent)' : 'var(--ok)'} strokeWidth="10" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - progress)} style={{ transition: 'stroke-dashoffset .3s linear' }} />
            </svg>
            <div className="relative text-center">
              <div role="timer" aria-live="off" className="font-display text-6xl font-bold tabular-nums text-head sm:text-7xl">
                {clock}
              </div>
              <div className="mt-1 text-sm text-soft">{LABEL[phase]}</div>
            </div>
          </div>

          <div className="mt-6 flex items-center gap-2" aria-label={`${cycles % 4} / 4 мөчлөг`}>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={`h-2.5 w-2.5 rounded-full ${i < cycles % 4 ? 'bg-accent' : 'bg-line'}`} />
            ))}
            <span className="ml-2 text-xs text-muted">Энэ удаад {cycles} мөчлөг · {log.length} нийт</span>
          </div>

          <div className="mt-8 flex items-center gap-3">
            <button type="button" className="btn-icon h-12 w-12 bg-chip" aria-label="Дахин эхлүүлэх" onClick={reset}>
              <RotateCcw size={18} />
            </button>
            {running ? (
              <button type="button" className="btn btn-primary h-14 min-w-[150px] rounded-2xl text-base" onClick={pause}>
                <Pause size={18} /> Түр зогсоох
              </button>
            ) : (
              <button type="button" className="btn btn-primary h-14 min-w-[150px] rounded-2xl text-base" onClick={start}>
                <Play size={18} /> {remaining < total ? 'Үргэлжлүүлэх' : 'Эхлэх'}
              </button>
            )}
            {phase === 'focus' ? (
              <button type="button" className="btn-icon h-12 w-12 bg-chip" aria-label="Дуусгаж бүртгэх" title="Дуусгаж бүртгэх" onClick={stopEarly} disabled={!running && remaining === total}>
                <Square size={16} />
              </button>
            ) : (
              <button type="button" className="btn-icon h-12 w-12 bg-chip" aria-label="Завсарлагыг алгасах" onClick={() => switchPhase('focus', false)}>
                <SkipForward size={18} />
              </button>
            )}
          </div>

          {askDone && task && (
            <div className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-accent-line bg-accent-soft px-4 py-3 text-sm">
              <span className="text-head">«{task.title}» ажлыг дуусгасан уу?</span>
              <button type="button" className="btn btn-primary h-8 px-3 text-[13px]" onClick={markTaskDone}>
                <Check size={14} /> Тийм
              </button>
              <button type="button" className="text-[13px] text-muted" onClick={() => setAskDone(false)}>
                Үгүй, үргэлжлүүлнэ
              </button>
            </div>
          )}
        </section>

        <div className="flex min-w-0 flex-[2_1_300px] flex-col gap-6">
          <section aria-labelledby="f-what" className="card px-5 py-5">
            <div className="mb-3 flex items-center">
              <h2 id="f-what" className="section-title mr-auto">
                Юун дээр ажиллах вэ?
              </h2>
              <button type="button" className="btn-icon h-8 w-8" aria-label="Таймерын тохиргоо" onClick={() => setShowSettings(true)}>
                <Settings2 size={16} />
              </button>
            </div>
            <div className="flex flex-col gap-3">
              <label className="label">
                Ажил
                <select
                  className="input"
                  value={taskId}
                  disabled={running}
                  onChange={(e) => {
                    setTaskId(e.target.value);
                    const t = tasks.find((x) => x.id === e.target.value);
                    if (t?.course_id) setCourseId(t.course_id);
                  }}
                >
                  <option value="">— Тодорхой ажилгүй —</option>
                  {tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="label">
                Хичээл (ахицад тооцогдоно)
                <select className="input" value={courseId} disabled={running} onChange={(e) => setCourseId(e.target.value)}>
                  <option value="">— Ерөнхий —</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          <section aria-labelledby="f-log" className="card px-5 py-5">
            <div className="mb-2 flex items-baseline">
              <h2 id="f-log" className="section-title mr-auto">
                Өнөөдрийн төвлөрөл
              </h2>
              <span className="font-display text-xl font-bold text-head">{fmtMinutes(todayMin)}</span>
            </div>
            {perCourse.length > 0 && (
              <div className="mb-3 flex h-2 overflow-hidden rounded-full bg-line" aria-hidden="true">
                {perCourse.map(([cid, m]) => (
                  <span key={cid || 'none'} style={{ width: `${(m / todayMin) * 100}%`, background: cid ? `var(--c-${byId(cid)?.color ?? 'slate'})` : 'var(--muted)' }} />
                ))}
              </div>
            )}
            {log.length === 0 ? (
              <p className="py-3 text-sm text-muted">Өнөөдөр төвлөрсөн цаг бүртгэгдээгүй байна. Эхний 25 минутаа эхлүүлээрэй!</p>
            ) : (
              log.map((l) => {
                const c = byId(l.course_id);
                return (
                  <div key={l.id} className="flex items-center gap-3 border-t border-line2 py-2.5 text-sm">
                    <span className="w-11 tabular-nums text-muted">{hm(new Date(l.started_at))}</span>
                    <CourseDot course={c} size={8} />
                    <span className="min-w-0 flex-1 truncate text-head">{c?.name ?? 'Ерөнхий'}</span>
                    <span className="text-soft">{l.duration_min} мин</span>
                  </div>
                );
              })
            )}
          </section>
        </div>
      </div>

      <Modal open={showSettings} onClose={() => setShowSettings(false)} title="Таймерын тохиргоо">
        <SettingsForm value={settings} onSave={saveSettings} />
      </Modal>
    </div>
  );
}

function SettingsForm({ value, onSave }: { value: Settings; onSave: (s: Settings) => void }) {
  const [s, setS] = useState(value);
  const num = (k: 'focus' | 'short' | 'long', label: string, max: number) => (
    <label className="label">
      {label} (мин)
      <input className="input" type="number" min={1} max={max} value={s[k]} onChange={(e) => setS({ ...s, [k]: Math.max(1, Math.min(max, Number(e.target.value) || 1)) })} />
    </label>
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave(s);
      }}
      className="flex flex-col gap-4"
    >
      <div className="grid grid-cols-3 gap-3">
        {num('focus', 'Төвлөрөх', 120)}
        {num('short', 'Богино', 30)}
        {num('long', 'Урт', 60)}
      </div>
      <label className="flex items-center gap-2.5 text-sm text-text">
        <input type="checkbox" className="h-4 w-4 accent-[var(--accent)]" checked={s.autoStart} onChange={(e) => setS({ ...s, autoStart: e.target.checked })} />
        Дараагийн үеийг автоматаар эхлүүлэх
      </label>
      <div className="flex gap-2.5">
        <button type="submit" className="btn btn-primary flex-1">
          Хадгалах
        </button>
        <button type="button" className="btn btn-outline" onClick={() => setS(DEFAULTS)}>
          Анхдагч
        </button>
      </div>
    </form>
  );
}
