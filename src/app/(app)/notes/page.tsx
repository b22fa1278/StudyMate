'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FileText, Plus, Search, Users } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { mnError, useCourses } from '@/lib/hooks';
import { blocksPreview, cloneBlocks, todoProgress } from '@/lib/blocks';
import { formatDateTime } from '@/lib/date';
import type { Group, Note, NoteTemplate } from '@/lib/types';
import { useApp } from '@/components/app-context';
import { CourseDot, Empty, Modal, PageHeader, Spinner } from '@/components/ui';
import NotebookView from './NotebookView';

/** FR-07/08: тэмдэглэлийн жагсаалт, загвараас үүсгэх */
export default function NotesPage() {
  const supabase = createClient();
  const router = useRouter();
  const { user, toast } = useApp();
  const { courses, byId } = useCourses();
  const [notes, setNotes] = useState<Note[]>([]);
  const [groups, setGroups] = useState<Pick<Group, 'id' | 'name'>[]>([]);
  const [templates, setTemplates] = useState<NoteTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState({ title: '', course_id: '', group_id: '', template: '' });
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<'list' | 'binder'>('list');
  useEffect(() => {
    try {
      if (localStorage.getItem('sm-notes-view') === 'binder') setView('binder');
    } catch {}
  }, []);
  const switchView = (v: 'list' | 'binder') => {
    setView(v);
    try {
      localStorage.setItem('sm-notes-view', v);
    } catch {}
  };

  const load = useCallback(async () => {
    const [n, g, t] = await Promise.all([
      supabase.from('notes').select('*').order('updated_at', { ascending: false }).limit(300),
      supabase.from('groups').select('id, name').order('created_at'),
      supabase.from('note_templates').select('*').order('created_at'),
    ]);
    if (n.error) toast(mnError(n.error), 'error');
    setNotes((n.data ?? []) as Note[]);
    setGroups((g.data ?? []) as Pick<Group, 'id' | 'name'>[]);
    setTemplates((t.data ?? []) as NoteTemplate[]);
    setLoading(false);
  }, [supabase, toast]);
  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return notes.filter((n) => {
      const okFilter = filter === 'all' || (filter === 'mine' ? !n.group_id : filter === 'shared' ? !!n.group_id : n.course_id === filter);
      const okTerm = !term || n.title.toLowerCase().includes(term) || blocksPreview(n.blocks, 2000).toLowerCase().includes(term);
      return okFilter && okTerm;
    });
  }, [notes, filter, q]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const tpl = templates.find((t) => t.id === draft.template);
    const { data, error } = await supabase
      .from('notes')
      .insert({
        title: draft.title.trim() || tpl?.name || 'Гарчиггүй',
        course_id: draft.course_id || null,
        group_id: draft.group_id || null,
        blocks: cloneBlocks(tpl?.blocks),
      })
      .select('id')
      .single();
    setBusy(false);
    if (error || !data) return toast(mnError(error), 'error');
    router.push(`/notes/${data.id}`);
  }

  const groupName = (id: string | null) => groups.find((g) => g.id === id)?.name;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Тэмдэглэл" sub="Лекц, бэлтгэл, санаагаа нэг дор — бүлэгтэйгээ хуваалцаж болно">
        <div className="seg" role="group" aria-label="Харагдац">
          <button type="button" aria-pressed={view === 'list'} onClick={() => switchView('list')} className={`seg-btn ${view === 'list' ? 'seg-on' : ''}`}>
            Жагсаалт
          </button>
          <button type="button" aria-pressed={view === 'binder'} onClick={() => switchView('binder')} className={`seg-btn ${view === 'binder' ? 'seg-on' : ''}`}>
            Дэвтэр
          </button>
        </div>
        <button
          type="button"
          className="btn btn-accent"
          onClick={() => {
            setDraft({ title: '', course_id: '', group_id: '', template: '' });
            setCreating(true);
          }}
        >
          <Plus size={16} /> Шинэ тэмдэглэл
        </button>
      </PageHeader>

      {view === 'binder' ? (
        loading ? <Spinner /> : <NotebookView notes={notes} courses={courses} />
      ) : (
      <>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {[
          { v: 'all', l: 'Бүгд' },
          { v: 'mine', l: 'Хувийн' },
          { v: 'shared', l: 'Бүлгийн' },
        ].map((f) => (
          <button key={f.v} type="button" aria-pressed={filter === f.v} onClick={() => setFilter(f.v)} className={`chip ${filter === f.v ? 'chip-on' : 'chip-off'}`}>
            {f.l}
          </button>
        ))}
        {courses.map((c) => (
          <button key={c.id} type="button" aria-pressed={filter === c.id} onClick={() => setFilter(c.id)} className={`chip gap-1.5 ${filter === c.id ? 'chip-on' : 'chip-off'}`}>
            <CourseDot course={c} size={7} /> {c.name}
          </button>
        ))}
        <label className="relative ml-auto min-w-[180px] flex-1 sm:max-w-[240px]">
          <span className="sr-only">Тэмдэглэл хайх</span>
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input className="input pl-9" placeholder="Хайх…" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>

      {loading ? (
        <Spinner />
      ) : filtered.length === 0 ? (
        <div className="card">
          <Empty title={notes.length ? 'Тохирох тэмдэглэл алга' : 'Анхны тэмдэглэлээ бичээрэй'} text={notes.length ? undefined : '«Лекцийн тэмдэглэл», «Шалгалтын бэлтгэл» зэрэг бэлэн загвараас эхэлж болно.'} />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((n) => {
            const c = byId(n.course_id);
            const prog = todoProgress(n.blocks);
            return (
              <Link key={n.id} href={`/notes/${n.id}`} className="card flex min-h-[150px] flex-col gap-2 p-5 transition hover:border-accent-line">
                <div className="flex items-center gap-2 text-xs text-muted">
                  {c ? <CourseDot course={c} size={8} /> : <FileText size={13} aria-hidden="true" />}
                  <span className="truncate">{c?.name ?? 'Ерөнхий'}</span>
                  {n.group_id && (
                    <span className="ml-auto inline-flex items-center gap-1 rounded-md bg-chip px-1.5 py-0.5 text-[11px] text-soft">
                      <Users size={11} aria-hidden="true" /> {groupName(n.group_id) ?? 'Бүлэг'}
                    </span>
                  )}
                </div>
                <h2 className="line-clamp-2 font-semibold text-head">{n.title}</h2>
                <p className="line-clamp-3 flex-1 text-sm text-soft">{blocksPreview(n.blocks) || <span className="text-muted">Хоосон</span>}</p>
                <div className="flex items-center text-xs text-muted">
                  <span>{formatDateTime(n.updated_at)}</span>
                  {prog.total > 0 && (
                    <span className="ml-auto">
                      ☐ {prog.done}/{prog.total}
                    </span>
                  )}
                  {n.user_id !== user.id && <span className="ml-auto">Бусдын</span>}
                </div>
              </Link>
            );
          })}
        </div>
      )}

      </>
      )}

      <Modal open={creating} onClose={() => setCreating(false)} title="Шинэ тэмдэглэл">
        <form onSubmit={create} className="flex flex-col gap-4">
          <label className="label">
            Гарчиг
            <input className="input" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Жишээ нь: 5-р долоо хоногийн лекц" maxLength={200} />
          </label>
          <div className="label">
            Загвар
            <div className="grid gap-2 sm:grid-cols-2">
              {[{ id: '', name: 'Хоосон хуудас', blocks: [] } as Pick<NoteTemplate, 'id' | 'name' | 'blocks'>, ...templates].map((t) => (
                <button
                  key={t.id || 'blank'}
                  type="button"
                  aria-pressed={draft.template === t.id}
                  onClick={() => setDraft({ ...draft, template: t.id })}
                  className={`rounded-xl border px-3.5 py-3 text-left ${draft.template === t.id ? 'border-accent bg-accent-soft' : 'border-line hover:bg-raised'}`}
                >
                  <span className="block text-sm font-semibold text-head">{t.name}</span>
                  <span className="block truncate text-xs text-muted">{t.blocks.length ? blocksPreview(t.blocks, 60) : 'Цэвэр эхлэл'}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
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
            <label className="label">
              Бүлэгтэй хуваалцах
              <select className="input" value={draft.group_id} onChange={(e) => setDraft({ ...draft, group_id: e.target.value })}>
                <option value="">Хувийн</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <button type="submit" disabled={busy} className="btn btn-primary mt-1">
            Үүсгэх
          </button>
        </form>
      </Modal>
    </div>
  );
}
