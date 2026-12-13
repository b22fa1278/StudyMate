'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Layers, Pencil, Play, Plus, Search, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { mnError, useCourses } from '@/lib/hooks';
import { BOX_DAYS, BOX_LABELS, FREE_CARD_LIMIT } from '@/lib/flashcards';
import { isPremium } from '@/lib/profile';
import type { Flashcard } from '@/lib/types';
import { useApp } from '@/components/app-context';
import { CourseDot, Empty, Modal, PageHeader, Spinner } from '@/components/ui';
import ReviewSession from './ReviewSession';

type Draft = { id?: string; front: string; back: string; course_id: string };

/**
 * Давтлага — StudyMate-ийн онцгой боломж.
 * Leitner систем: карт бүр 1–5-р хайрцагт байна. Зөв хариулбал дараагийн хайрцаг руу шилжиж
 * улам удаан хугацааны дараа (1, 2, 4, 8, 16 өдөр) гарна, буруу бол 1-р хайрцаг руу буцна.
 */
export default function ReviewPage() {
  const supabase = createClient();
  const { profile, toast } = useApp();
  const { courses, byId } = useCourses();
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [course, setCourse] = useState('all');
  const [q, setQ] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [session, setSession] = useState<Flashcard[] | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const { data, error: err } = await supabase.from('flashcards').select('*').order('due_at');
    if (err) setError(mnError(err));
    setCards((data ?? []) as Flashcard[]);
    setLoading(false);
  }, [supabase]);
  useEffect(() => {
    void load();
  }, [load]);

  const inCourse = useMemo(() => cards.filter((c) => course === 'all' || (course === 'none' ? !c.course_id : c.course_id === course)), [cards, course]);
  const now = Date.now();
  const due = inCourse.filter((c) => new Date(c.due_at).getTime() <= now);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return inCourse.filter((c) => !t || c.front.toLowerCase().includes(t) || c.back.toLowerCase().includes(t));
  }, [inCourse, q]);
  const boxCounts = BOX_LABELS.map((_, i) => inCourse.filter((c) => c.box === i + 1).length);
  const premium = isPremium(profile);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    const front = draft.front.trim();
    const back = draft.back.trim();
    if (front.length < 1 || back.length < 1) return setFormErr('Асуулт болон хариултаа хоёуланг нь бөглөнө үү.');
    if (front.length > 500 || back.length > 2000) return setFormErr('Асуулт 500, хариулт 2000 тэмдэгтээс хэтрэхгүй.');
    setSaving(true);
    setFormErr(null);
    const row = { front, back, course_id: draft.course_id || null };
    const { error: err } = draft.id ? await supabase.from('flashcards').update(row).eq('id', draft.id) : await supabase.from('flashcards').insert(row);
    setSaving(false);
    if (err) return setFormErr(/duplicate/i.test(err.message) ? 'Ийм асуулттай карт аль хэдийн байна.' : mnError(err));
    toast(draft.id ? 'Карт шинэчлэгдлээ' : 'Карт нэмэгдлээ');
    setDraft(null);
    void load();
  }

  async function remove(c: Flashcard) {
    if (!window.confirm(`«${c.front}» картыг устгах уу?`)) return;
    const { error: err } = await supabase.from('flashcards').delete().eq('id', c.id);
    if (err) return toast(mnError(err), 'error');
    setCards((xs) => xs.filter((x) => x.id !== c.id));
    toast('Карт устгагдлаа');
  }

  if (session)
    return (
      <ReviewSession
        cards={session}
        courseName={(id) => byId(id)?.name ?? null}
        onExit={() => {
          setSession(null);
          void load();
        }}
      />
    );

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Давтлага" sub="Онол, нэр томьёогоо карт болгож, мартахаас нь өмнө давтана">
        <button type="button" className="btn btn-outline" onClick={() => setDraft({ front: '', back: '', course_id: course !== 'all' && course !== 'none' ? course : '' })}>
          <Plus size={16} /> Карт нэмэх
        </button>
        <button type="button" className="btn btn-primary" disabled={!due.length} onClick={() => setSession([...due].sort(() => Math.random() - 0.5))}>
          <Play size={16} /> Давтах {due.length > 0 && `(${due.length})`}
        </button>
      </PageHeader>

      {loading ? (
        <Spinner />
      ) : error ? (
        <div className="card p-6 text-center" role="alert">
          <p className="mb-3 text-danger">{error}</p>
          <button type="button" className="btn btn-outline" onClick={() => void load()}>
            Дахин оролдох
          </button>
        </div>
      ) : cards.length === 0 ? (
        <div className="card">
          <Empty
            title="Одоогоор карт алга"
            text="Тэмдэглэлдээ «Нэр томьёо :: тайлбар» гэж бичээд «Карт үүсгэх» дарахад автоматаар карт болно. Эсвэл гараар нэмээрэй."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" className="btn btn-primary" onClick={() => setDraft({ front: '', back: '', course_id: '' })}>
                  <Plus size={15} /> Эхний картаа нэмэх
                </button>
                <Link href="/notes" className="btn btn-outline">
                  Тэмдэглэл рүү
                </Link>
              </div>
            }
          />
        </div>
      ) : (
        <>
          <div className="mb-6 grid gap-4 md:grid-cols-[1fr_1.6fr]">
            <section className="card flex items-center gap-5 p-6">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-accent-soft text-accent">
                <Layers size={26} aria-hidden="true" />
              </span>
              <div>
                <div className="font-display text-4xl font-extrabold text-head">{due.length}</div>
                <div className="text-sm text-muted">өнөөдөр давтах карт</div>
                {!premium && (
                  <div className="mt-1 text-xs text-muted">
                    {cards.length}/{FREE_CARD_LIMIT} карт ·{' '}
                    <Link href="/billing" className="text-accent hover:underline">
                      Premium-д хязгааргүй
                    </Link>
                  </div>
                )}
              </div>
            </section>
            <section className="card p-6" aria-label="Хайрцгаар">
              <div className="mb-3 flex items-baseline">
                <h2 className="section-title mr-auto">Цээжилсэн түвшин</h2>
                <span className="text-xs text-muted">{inCourse.length ? Math.round((boxCounts[4] / inCourse.length) * 100) : 0}% цээжилсэн</span>
              </div>
              <div className="flex h-20 items-end gap-2">
                {boxCounts.map((n, i) => (
                  <div key={i} className="flex flex-1 flex-col items-center gap-1">
                    <span className="text-xs font-semibold text-head">{n}</span>
                    <span className="w-full rounded-md" style={{ height: `${Math.max(4, (n / Math.max(1, ...boxCounts)) * 52)}px`, background: 'var(--accent)', opacity: 0.3 + i * 0.17 }} />
                  </div>
                ))}
              </div>
              <div className="mt-1.5 flex gap-2 text-center text-[10px] text-muted">
                {BOX_LABELS.map((l, i) => (
                  <span key={l} className="flex-1">
                    {l}
                    <br />
                    {BOX_DAYS[i]} өдөр
                  </span>
                ))}
              </div>
            </section>
          </div>

          <div className="mb-4 flex flex-wrap items-center gap-2">
            {[
              { v: 'all', l: 'Бүх хичээл' },
              { v: 'none', l: 'Хичээлгүй' },
            ].map((x) => (
              <button key={x.v} type="button" aria-pressed={course === x.v} onClick={() => setCourse(x.v)} className={`chip ${course === x.v ? 'chip-on' : 'chip-off'}`}>
                {x.l}
              </button>
            ))}
            {courses.map((c) => (
              <button key={c.id} type="button" aria-pressed={course === c.id} onClick={() => setCourse(c.id)} className={`chip gap-1.5 ${course === c.id ? 'chip-on' : 'chip-off'}`}>
                <CourseDot course={c} size={7} /> {c.name}
              </button>
            ))}
            <label className="relative ml-auto min-w-[180px] flex-1 sm:max-w-[240px]">
              <span className="sr-only">Карт хайх</span>
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input className="input pl-9" placeholder="Хайх…" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
          </div>

          <section className="card px-5 py-2">
            {shown.length === 0 ? (
              <Empty title="Тохирох карт алга" text="Шүүлтүүр эсвэл хайлтаа өөрчилнө үү." />
            ) : (
              shown.map((c) => {
                const isDue = new Date(c.due_at).getTime() <= now;
                return (
                  <div key={c.id} className="flex items-start gap-3 border-t border-line2 py-3 first:border-0">
                    <CourseDot course={byId(c.course_id)} />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-head">{c.front}</div>
                      <div className="line-clamp-2 text-sm text-muted">{c.back}</div>
                    </div>
                    <div className="hidden shrink-0 text-right text-xs sm:block">
                      <div className="text-soft">{BOX_LABELS[c.box - 1]}</div>
                      <div className={isDue ? 'font-semibold text-accent' : 'text-muted'}>{isDue ? 'Давтах' : `${Math.ceil((new Date(c.due_at).getTime() - now) / 86_400_000)} өдрийн дараа`}</div>
                    </div>
                    <button type="button" aria-label="Засах" className="rounded-lg p-1.5 text-muted hover:text-head" onClick={() => setDraft({ id: c.id, front: c.front, back: c.back, course_id: c.course_id ?? '' })}>
                      <Pencil size={15} />
                    </button>
                    <button type="button" aria-label="Устгах" className="rounded-lg p-1.5 text-muted hover:text-danger" onClick={() => remove(c)}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                );
              })
            )}
          </section>
        </>
      )}

      <Modal open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? 'Карт засах' : 'Шинэ карт'}>
        {draft && (
          <form onSubmit={save} className="flex flex-col gap-4" noValidate>
            <label className="label">
              Асуулт / нэр томьёо
              <input className="input" value={draft.front} onChange={(e) => setDraft({ ...draft, front: e.target.value })} maxLength={500} placeholder="Жишээ нь: Инфляци" required />
            </label>
            <label className="label">
              Хариулт / тайлбар
              <textarea className="textarea" rows={4} value={draft.back} onChange={(e) => setDraft({ ...draft, back: e.target.value })} maxLength={2000} placeholder="Үнийн ерөнхий түвшин тасралтгүй өсөх үзэгдэл" required />
            </label>
            <label className="label">
              Хичээл
              <select className="input" value={draft.course_id} onChange={(e) => setDraft({ ...draft, course_id: e.target.value })}>
                <option value="">— Сонгоогүй —</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            {formErr && (
              <p className="text-sm text-danger" role="alert">
                {formErr}
              </p>
            )}
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Хадгалж байна…' : 'Хадгалах'}
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
}
