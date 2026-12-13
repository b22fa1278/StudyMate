'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Layers } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { mnError } from '@/lib/hooks';
import { formatDateTime, dueLabel } from '@/lib/date';
import { extractCards } from '@/lib/flashcards';
import { COURSE_HEX, KIND_LABEL } from '@/lib/week';
import type { Course, Flashcard, Note, Task } from '@/lib/types';
import { useApp } from '@/components/app-context';
import { Empty } from '@/components/ui';

type Tab = 'notes' | 'cards' | 'tasks';
type Folder = { id: string; no: string; name: string; short: string; color: string; meta: string; notes: Note[] };

/**
 * Тэмдэглэлийн «Дэвтэр» харагдац: хичээл бүр шилэн хавтсанд байгаа өнгөт карт.
 * Карт дээр дарахад тухайн хичээлийн дэвтэр нээгдэнэ — тэмдэглэл, давтлагын карт, даалгавар нэг дор.
 */
export default function NotebookView({ notes, courses }: { notes: Note[]; courses: Course[] }) {
  const supabase = createClient();
  const { user, toast } = useApp();
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [sel, setSel] = useState(0);
  const [tab, setTab] = useState<Tab>('notes');
  const [noteId, setNoteId] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([supabase.from('flashcards').select('*'), supabase.from('tasks').select('*').eq('status', 'todo').order('due_at', { ascending: true, nullsFirst: false })]).then(([c, t]) => {
      setCards((c.data ?? []) as Flashcard[]);
      setTasks((t.data ?? []) as Task[]);
    });
  }, [supabase]);

  // Хичээл бүр нэг хавтас; хичээлгүй тэмдэглэлүүд «Ерөнхий» хавтсанд
  const folders: Folder[] = useMemo(() => {
    const list = courses.map((c, i) => {
      const ns = notes.filter((n) => n.course_id === c.id);
      return { id: c.id, no: String(i + 1).padStart(2, '0'), name: c.name, short: c.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 4).toUpperCase(), color: COURSE_HEX[c.color] ?? '#94a3b8', meta: [c.teacher, `${ns.length} тэмдэглэл`].filter(Boolean).join(' · '), notes: ns };
    });
    const general = notes.filter((n) => !n.course_id);
    if (general.length) list.push({ id: '', no: String(list.length + 1).padStart(2, '0'), name: 'Ерөнхий', short: 'ALL', color: '#94a3b8', meta: `${general.length} тэмдэглэл`, notes: general });
    return list;
  }, [courses, notes]);

  const cur = folders[Math.min(sel, folders.length - 1)];
  const curNote = cur?.notes.find((n) => n.id === noteId) ?? cur?.notes[0] ?? null;
  const curCards = cards.filter((c) => (cur?.id ? c.course_id === cur.id : !c.course_id));
  const curTasks = tasks.filter((t) => (cur?.id ? t.course_id === cur.id : !t.course_id));

  async function makeCards(n: Note) {
    const found = extractCards(n.blocks);
    if (!found.length) return toast('«Нэр томьёо :: тайлбар» хэлбэртэй мөр олдсонгүй', 'error');
    const rows = found.map((c) => ({ ...c, user_id: user.id, note_id: n.id, course_id: n.course_id }));
    const { data, error } = await supabase.from('flashcards').upsert(rows, { onConflict: 'user_id,front,note_id', ignoreDuplicates: true }).select('*');
    if (error) return toast(mnError(error), 'error');
    setCards((xs) => [...xs, ...((data ?? []) as Flashcard[])]);
    toast(data?.length ? `${data.length} карт нэмэгдлээ` : 'Бүх карт аль хэдийн үүссэн байна');
  }

  if (!folders.length)
    return (
      <div className="card">
        <Empty title="Хичээл алга" text="Хичээлийн хуваарь хэсэгт хичээлээ нэмбэл энд хичээл бүр өөрийн дэвтэртэй болно." action={<Link href="/schedule" className="btn btn-outline">Хичээл нэмэх</Link>} />
      </div>
    );

  const step = Math.min(56, 220 / Math.max(1, folders.length - 1));

  return (
    <div className="flex flex-wrap items-start gap-9">
      <section aria-label="Хичээлийн хавтас" className="min-w-0 flex-[0_1_440px]">
        <div className="relative mx-auto h-[440px] w-full max-w-[440px]">
          {folders.map((f, i) => {
            const on = i === sel;
            return (
              <button
                key={f.id || 'general'}
                type="button"
                aria-pressed={on}
                aria-label={`${f.name} — дэвтэр нээх`}
                onClick={() => {
                  setSel(i);
                  setNoteId(null);
                }}
                className={`folder-card absolute bottom-[34px] box-border flex h-[290px] w-[196px] flex-col rounded-2xl border border-white/25 p-[18px] text-left ${on ? 'is-on' : ''}`}
                style={{
                  left: 16 + i * step,
                  zIndex: on ? 15 : 10 - Math.abs(i - sel),
                  background: f.color,
                  backgroundImage: 'linear-gradient(150deg, rgba(255,255,255,.32), transparent 55%)',
                  boxShadow: '-8px 0 20px rgba(0,0,0,.3)',
                  ['--lift' as string]: on ? '-96px' : '0px',
                  ['--tilt' as string]: on ? '-2deg' : `${(i - 2) * 1.4}deg`,
                }}
              >
                <span className="flex items-start justify-between">
                  <span className="font-display text-[40px] font-extrabold leading-none text-[#0e1014]">{f.no}</span>
                  <span className="text-[11px] font-bold tracking-[0.14em] text-black/60 [writing-mode:vertical-rl]">{f.short}</span>
                </span>
                <span className="mt-3 font-display text-[17px] font-bold leading-tight text-[#0e1014]">{f.name}</span>
                <span className="mt-1.5 text-xs text-black/70">{f.meta}</span>
              </button>
            );
          })}
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 z-20 h-[210px] rounded-b-[20px] rounded-t-xl border border-line backdrop-blur-xl" style={{ background: 'color-mix(in srgb, var(--surface) 70%, transparent)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.18), var(--shadow)' }}>
            <div className="absolute left-1/2 top-[84px] h-6 w-[92px] -translate-x-1/2 rounded-xl bg-raised" />
          </div>
        </div>
      </section>

      <section aria-label="Нээлттэй дэвтэр" className="min-w-0 flex-[1_1_480px]">
        <div key={cur.id} className="anim-rise relative rounded-2xl border border-line shadow-[var(--shadow)] backdrop-blur-xl" style={{ background: 'color-mix(in srgb, var(--surface) 88%, transparent)', borderTop: `4px solid ${cur.color}` }}>
          <div aria-hidden="true" className="absolute bottom-6 left-[18px] top-6 flex flex-col justify-between">
            {Array.from({ length: 9 }, (_, i) => (
              <span key={i} className="h-3 w-3 rounded-full bg-bg shadow-[inset_0_1px_3px_rgba(0,0,0,.4)]" />
            ))}
          </div>
          <div className="py-6 pl-14 pr-6 sm:pr-7">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-lg px-2 py-1 font-display text-[13px] font-extrabold text-[#0e1014]" style={{ background: cur.color }}>
                {cur.no}
              </span>
              <h2 className="font-display text-[22px] font-bold text-head">{cur.name}</h2>
            </div>
            <div className="mt-1 text-[13px] text-muted">{cur.meta}</div>

            <div role="tablist" aria-label="Дэвтрийн хэсэг" className="seg mb-3 mt-4">
              {(
                [
                  ['notes', `Тэмдэглэл ${cur.notes.length}`],
                  ['cards', `Карт ${curCards.length}`],
                  ['tasks', `Даалгавар ${curTasks.length}`],
                ] as [Tab, string][]
              ).map(([v, l]) => (
                <button key={v} type="button" role="tab" aria-selected={tab === v} onClick={() => setTab(v)} className={`seg-btn ${tab === v ? 'seg-on' : ''}`}>
                  {l}
                </button>
              ))}
            </div>

            {tab === 'notes' &&
              (cur.notes.length === 0 ? (
                <Empty title="Энэ хичээлд тэмдэглэл алга" text="«Шинэ тэмдэглэл» дарж хичээлээ сонгоорой." />
              ) : (
                <>
                  <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
                    {cur.notes.map((n) => (
                      <button key={n.id} type="button" onClick={() => setNoteId(n.id)} className={`chip shrink-0 ${curNote?.id === n.id ? 'chip-on' : 'chip-off'}`}>
                        {n.title}
                      </button>
                    ))}
                  </div>
                  {curNote && (
                    <>
                      <div className="min-h-[260px]" style={{ backgroundImage: 'repeating-linear-gradient(180deg, transparent 0 39px, var(--line2) 39px 40px)' }}>
                        {curNote.blocks.slice(0, 14).map((b) => {
                          const i = b.text.indexOf('::');
                          if (i >= 0)
                            return (
                              <div key={b.id} className="table text-sm leading-[40px] text-head" style={{ background: `linear-gradient(180deg, transparent 60%, ${cur.color}55 60%)` }}>
                                <b>{b.text.slice(0, i).trim()}</b> — {b.text.slice(i + 2).trim()}
                              </div>
                            );
                          const cls = b.type === 'h1' || b.type === 'h2' ? 'font-display text-lg font-bold text-head' : b.type === 'quote' ? 'text-sm font-semibold text-accent' : 'text-sm text-soft';
                          return (
                            <div key={b.id} className={`truncate leading-[40px] ${cls}`}>
                              {b.type === 'bullet' ? '• ' : b.type === 'todo' ? (b.checked ? '☑ ' : '☐ ') : ''}
                              {b.text || ' '}
                            </div>
                          );
                        })}
                      </div>
                      <div className="mt-4 flex flex-wrap items-center gap-2.5">
                        <button type="button" className="btn btn-primary" onClick={() => makeCards(curNote)}>
                          <Layers size={15} /> «::» мөрөөс {extractCards(curNote.blocks).length} карт үүсгэх
                        </button>
                        <Link href={`/notes/${curNote.id}`} className="btn btn-outline">
                          <ExternalLink size={15} /> Засах
                        </Link>
                        <span className="ml-auto text-xs text-muted">{formatDateTime(curNote.updated_at)}</span>
                      </div>
                    </>
                  )}
                </>
              ))}

            {tab === 'cards' &&
              (curCards.length === 0 ? (
                <Empty title="Карт алга" text="Тэмдэглэлдээ «Нэр томьёо :: тайлбар» гэж бичээд карт үүсгээрэй." />
              ) : (
                <div className="flex flex-col">
                  {curCards.slice(0, 12).map((c) => (
                    <div key={c.id} className="border-t border-line2 py-2.5 first:border-0">
                      <div className="text-sm font-semibold text-head">{c.front}</div>
                      <div className="line-clamp-1 text-[13px] text-muted">{c.back}</div>
                    </div>
                  ))}
                  <Link href="/review" className="btn btn-primary mt-3 self-start">
                    <Layers size={15} /> Давтах
                  </Link>
                </div>
              ))}

            {tab === 'tasks' &&
              (curTasks.length === 0 ? (
                <Empty title="Хийх ажил алга" />
              ) : (
                <div className="flex flex-col">
                  {curTasks.slice(0, 12).map((t) => {
                    const due = dueLabel(t.due_at);
                    return (
                      <div key={t.id} className="flex items-center gap-3 border-t border-line2 py-2.5 first:border-0">
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-head">{t.title}</span>
                        <span className="text-xs text-muted">{KIND_LABEL[t.kind]}</span>
                        <span className={`text-xs ${due.tone === 'overdue' ? 'text-danger' : 'text-soft'}`}>{due.text}</span>
                      </div>
                    );
                  })}
                </div>
              ))}
          </div>
        </div>
      </section>
    </div>
  );
}
