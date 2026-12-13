'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Layers, LayoutTemplate, Trash2, Users } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { mnError, useCourses } from '@/lib/hooks';
import { cloneBlocks } from '@/lib/blocks';
import { formatDateTime } from '@/lib/date';
import { extractCards } from '@/lib/flashcards';
import type { Block, Group, Note, NoteTemplate } from '@/lib/types';
import { useApp } from '@/components/app-context';
import BlockEditor from '@/components/BlockEditor';
import { Empty, Modal, Spinner } from '@/components/ui';

type SaveState = 'saved' | 'dirty' | 'saving' | 'error';

/** FR-07: Notion шиг блок засварлагч, автоматаар хадгална */
export default function NoteEditorPage({ params }: { params: { id: string } }) {
  const supabase = createClient();
  const router = useRouter();
  const { user, toast } = useApp();
  const { courses } = useCourses();
  const [note, setNote] = useState<Note | null>(null);
  const [missing, setMissing] = useState(false);
  const [group, setGroup] = useState<Pick<Group, 'id' | 'name' | 'leader_id'> | null>(null);
  const [templates, setTemplates] = useState<NoteTemplate[]>([]);
  const [tplOpen, setTplOpen] = useState(false);
  const [save, setSave] = useState<SaveState>('saved');
  const pending = useRef<Partial<Note>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.from('notes').select('*').eq('id', params.id).maybeSingle();
      if (error || !data) return setMissing(true);
      const n = data as Note;
      setNote({ ...n, blocks: Array.isArray(n.blocks) ? n.blocks : [] });
      if (n.group_id) {
        const g = await supabase.from('groups').select('id, name, leader_id').eq('id', n.group_id).maybeSingle();
        setGroup((g.data as Pick<Group, 'id' | 'name' | 'leader_id'>) ?? null);
      }
    })();
  }, [supabase, params.id]);

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const patch = pending.current;
    if (!Object.keys(patch).length) return;
    pending.current = {};
    setSave('saving');
    const { error } = await supabase.from('notes').update(patch).eq('id', params.id);
    if (error) {
      pending.current = { ...patch, ...pending.current };
      setSave('error');
      toast(mnError(error), 'error');
    } else setSave(Object.keys(pending.current).length ? 'dirty' : 'saved');
  }, [supabase, params.id, toast]);

  const change = (patch: Partial<Note>) => {
    setNote((n) => (n ? { ...n, ...patch } : n));
    pending.current = { ...pending.current, ...patch };
    setSave('dirty');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 800);
  };

  // хуудаснаас гарах үед хадгалагдаагүй өөрчлөлтийг илгээх
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (Object.keys(pending.current).length) {
        void flush();
        e.preventDefault();
      }
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('beforeunload', warn);
      void flush();
    };
  }, [flush]);

  async function openTemplates() {
    if (!templates.length) {
      const { data } = await supabase.from('note_templates').select('*').order('created_at');
      setTemplates((data ?? []) as NoteTemplate[]);
    }
    setTplOpen(true);
  }

  function applyTemplate(t: NoteTemplate) {
    if (!note) return;
    const hasText = note.blocks.some((b) => b.text.trim());
    const blocks: Block[] = hasText ? [...note.blocks, ...cloneBlocks(t.blocks)] : cloneBlocks(t.blocks);
    change({ blocks });
    setTplOpen(false);
  }

  // «Нэр томьёо :: тайлбар» мөрүүдээс давтлагын карт үүсгэнэ (давхардсаныг алгасна)
  async function makeCards() {
    if (!note) return;
    await flush();
    const found = extractCards(note.blocks);
    if (!found.length) return toast('«Нэр томьёо :: тайлбар» хэлбэртэй мөр олдсонгүй', 'error');
    const rows = found.map((c) => ({ ...c, user_id: user.id, note_id: note.id, course_id: note.course_id }));
    const { data, error } = await supabase.from('flashcards').upsert(rows, { onConflict: 'user_id,front,note_id', ignoreDuplicates: true }).select('id');
    if (error) return toast(mnError(error), 'error');
    const added = data?.length ?? 0;
    toast(added ? `${added} карт нэмэгдлээ — Давтлага хэсэгт давтаарай` : 'Бүх карт аль хэдийн үүссэн байна');
  }

  async function remove() {
    if (!note || !window.confirm('Энэ тэмдэглэлийг устгах уу? Буцаах боломжгүй.')) return;
    pending.current = {};
    const { error } = await supabase.from('notes').delete().eq('id', note.id);
    if (error) return toast(mnError(error), 'error');
    toast('Тэмдэглэл устгагдлаа');
    router.push('/notes');
  }

  if (missing)
    return (
      <div className="card mx-auto max-w-xl">
        <Empty title="Тэмдэглэл олдсонгүй" text="Устгагдсан эсвэл танд харах эрх алга." action={<Link href="/notes" className="btn btn-outline">Тэмдэглэл рүү буцах</Link>} />
      </div>
    );
  if (!note) return <Spinner />;

  const canDelete = note.user_id === user.id || group?.leader_id === user.id;
  const cardCount = extractCards(note.blocks).length;
  const ownsCourse = note.user_id === user.id;
  const statusText = { saved: 'Хадгалсан', dirty: 'Өөрчлөгдсөн…', saving: 'Хадгалж байна…', error: 'Хадгалж чадсангүй' }[save];

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Link href={group ? `/groups/${group.id}` : '/notes'} className="btn-icon h-9 w-9" aria-label="Буцах">
          <ArrowLeft size={18} />
        </Link>
        {group && (
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-chip px-2.5 py-1 text-xs text-soft">
            <Users size={12} aria-hidden="true" /> {group.name}
          </span>
        )}
        <span role="status" className={`ml-auto text-xs ${save === 'error' ? 'text-danger' : 'text-muted'}`}>
          {statusText}
        </span>
        <button type="button" className="btn btn-outline h-9 px-3 text-[13px]" onClick={makeCards} title="«Нэр томьёо :: тайлбар» мөрүүдийг карт болгоно">
          <Layers size={14} /> Карт үүсгэх{cardCount ? ` (${cardCount})` : ''}
        </button>
        <button type="button" className="btn btn-outline h-9 px-3 text-[13px]" onClick={openTemplates}>
          <LayoutTemplate size={14} /> Загвар
        </button>
        {canDelete && (
          <button type="button" className="btn-icon h-9 w-9 text-danger" aria-label="Устгах" onClick={remove}>
            <Trash2 size={16} />
          </button>
        )}
      </div>

      <article className="card px-5 py-6 sm:px-10 sm:py-9">
        <label className="sr-only" htmlFor="note-title">
          Гарчиг
        </label>
        <input
          id="note-title"
          className="w-full bg-transparent font-display text-[28px] font-bold leading-tight text-head outline-none placeholder:text-muted sm:text-[32px]"
          value={note.title}
          placeholder="Гарчиггүй"
          maxLength={200}
          onChange={(e) => change({ title: e.target.value })}
          onBlur={() => void flush()}
        />
        <div className="mb-6 mt-3 flex flex-wrap items-center gap-3 text-xs text-muted">
          {ownsCourse ? (
            <label className="inline-flex items-center gap-2">
              Хичээл
              <select className="input h-8 w-auto py-0 text-xs" value={note.course_id ?? ''} onChange={(e) => change({ course_id: e.target.value || null })}>
                <option value="">{courses.length ? 'Хичээлгүй' : 'Одоогоор сонгоогүй байна'}</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <span>Бүлгийн гишүүний тэмдэглэл</span>
          )}
          <span>Үүсгэсэн {formatDateTime(note.created_at)}</span>
        </div>
        <BlockEditor value={note.blocks} onChange={(blocks) => change({ blocks })} />
        <p className="mt-8 text-xs text-muted">Зөвлөмж: «/» дарж блокийн төрөл сонгоно. «# », «- », «[] », «&gt; » гэж бичээд гарчиг, жагсаалт, хийх ажил, ишлэл үүсгэнэ. «Инфляци :: Үнийн ерөнхий түвшин өсөх» гэж бичвэл «Карт үүсгэх» дарахад давтлагын карт болно.</p>
      </article>

      <Modal open={tplOpen} onClose={() => setTplOpen(false)} title="Загвар нэмэх">
        <p className="mb-3 text-sm text-muted">Загварын бүтэц тэмдэглэлийн төгсгөлд нэмэгдэнэ (хоосон бол орлоно).</p>
        <div className="flex flex-col gap-2">
          {templates.map((t) => (
            <button key={t.id} type="button" onClick={() => applyTemplate(t)} className="rounded-xl border border-line px-4 py-3 text-left hover:bg-raised">
              <span className="block font-semibold text-head">{t.name}</span>
              <span className="block text-xs text-muted">{t.blocks.length} блок</span>
            </button>
          ))}
          {!templates.length && <Empty title="Загвар алга" />}
        </div>
      </Modal>
    </div>
  );
}
