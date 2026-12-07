'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BellRing, Copy, Crown, FileText, LogOut, Plus, UserMinus } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { mnError } from '@/lib/hooks';
import { blocksPreview } from '@/lib/blocks';
import { dueLabel, formatDateTime, fromLocalInput, toLocalInput } from '@/lib/date';
import { initial } from '@/lib/profile';
import { GROUP_STATUSES, type Group, type GroupTask, type GroupTaskStatus, type Note } from '@/lib/types';
import { useApp } from '@/components/app-context';
import { Empty, Modal, Spinner } from '@/components/ui';

type MemberRow = { user_id: string; joined_at: string; profiles: { full_name: string | null } | null };
type Draft = { id?: string; title: string; description: string; assignee_id: string; due: string; status: GroupTaskStatus; created_by?: string | null };

/** FR-20–24: бүлгийн самбар, гишүүд, хуваалцсан тэмдэглэл */
export default function GroupPage({ params }: { params: { id: string } }) {
  const supabase = createClient();
  const router = useRouter();
  const { user, toast } = useApp();
  const gid = params.id;
  const [group, setGroup] = useState<Group | null>(null);
  const [missing, setMissing] = useState(false);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [tasks, setTasks] = useState<GroupTask[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'mine'>('all');
  const [busy, setBusy] = useState(false);

  const loadTasks = useCallback(async () => {
    const { data } = await supabase.from('group_tasks').select('*').eq('group_id', gid).order('due_at', { ascending: true, nullsFirst: false });
    setTasks((data ?? []) as GroupTask[]);
  }, [supabase, gid]);

  const loadAll = useCallback(async () => {
    const [g, m, n] = await Promise.all([
      supabase.from('groups').select('*').eq('id', gid).maybeSingle(),
      supabase.from('group_members').select('user_id, joined_at, profiles(full_name)').eq('group_id', gid).order('joined_at'),
      supabase.from('notes').select('*').eq('group_id', gid).order('updated_at', { ascending: false }),
    ]);
    if (!g.data) return setMissing(true);
    setGroup(g.data as Group);
    setMembers((m.data ?? []) as unknown as MemberRow[]);
    setNotes((n.data ?? []) as Note[]);
    void loadTasks();
  }, [supabase, gid, loadTasks]);

  useEffect(() => {
    void loadAll();
    // гишүүдийн өөрчлөлт шууд харагдана (Supabase Realtime)
    const ch = supabase
      .channel(`group-${gid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'group_tasks', filter: `group_id=eq.${gid}` }, () => void loadTasks())
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [supabase, gid, loadAll, loadTasks]);

  const isLeader = group?.leader_id === user.id;
  const nameOf = useCallback((uid: string | null) => {
    if (!uid) return null;
    const m = members.find((x) => x.user_id === uid);
    return m?.profiles?.full_name || (m ? 'Гишүүн' : 'Гарсан гишүүн');
  }, [members]);

  const visible = useMemo(() => (filter === 'mine' ? tasks.filter((t) => t.assignee_id === user.id) : tasks), [tasks, filter, user.id]);
  const done = tasks.filter((t) => t.status === 'done').length;
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;

  async function setStatus(t: GroupTask, status: GroupTaskStatus) {
    if (t.status === status) return;
    setTasks((xs) => xs.map((x) => (x.id === t.id ? { ...x, status } : x)));
    const { error } = await supabase.from('group_tasks').update({ status }).eq('id', t.id);
    if (error) {
      toast(mnError(error), 'error');
      void loadTasks();
    }
  }

  async function saveTask(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setBusy(true);
    const row = { title: draft.title.trim(), description: draft.description.trim() || null, assignee_id: draft.assignee_id || null, due_at: fromLocalInput(draft.due), status: draft.status };
    const { error } = draft.id ? await supabase.from('group_tasks').update(row).eq('id', draft.id) : await supabase.from('group_tasks').insert({ ...row, group_id: gid });
    setBusy(false);
    if (error) return toast(mnError(error), 'error');
    setDraft(null);
    void loadTasks();
  }

  async function deleteTask() {
    if (!draft?.id || !window.confirm('Энэ ажлыг устгах уу?')) return;
    const { error } = await supabase.from('group_tasks').delete().eq('id', draft.id);
    if (error) return toast(mnError(error), 'error');
    setDraft(null);
    void loadTasks();
  }

  async function nudge(t: GroupTask) {
    const { error } = await supabase.rpc('nudge_member', { p_task: t.id });
    if (error) return toast(mnError(error), 'error');
    toast(`${nameOf(t.assignee_id)}-д сануулга илгээлээ`);
  }

  async function rpc(fn: 'remove_member' | 'transfer_leadership', uid: string, confirmText: string) {
    if (!window.confirm(confirmText)) return;
    const { error } = await supabase.rpc(fn, { gid, uid });
    if (error) return toast(mnError(error), 'error');
    void loadAll();
  }

  async function leave() {
    const alone = members.length <= 1;
    if (!window.confirm(alone ? 'Та ганцаараа тул бүлэг бүхэлдээ устгагдана. Үргэлжлүүлэх үү?' : 'Бүлгээс гарах уу? Танд оноосон дуусаагүй ажлууд хариуцагчгүй болно.')) return;
    const { error } = await supabase.rpc('leave_group', { gid });
    if (error) return toast(mnError(error), 'error');
    router.push('/groups');
  }

  async function newNote() {
    const { data, error } = await supabase.from('notes').insert({ group_id: gid, title: 'Бүлгийн тэмдэглэл', blocks: [] }).select('id').single();
    if (error || !data) return toast(mnError(error), 'error');
    router.push(`/notes/${data.id}`);
  }

  async function copyInvite() {
    if (!group) return;
    const link = `${window.location.origin}/groups?join=${group.invite_code}`;
    try {
      await navigator.clipboard.writeText(link);
      toast('Урилгын холбоос хуулагдлаа');
    } catch {
      window.prompt('Холбоосыг хуулна уу:', link);
    }
  }

  if (missing)
    return (
      <div className="card mx-auto max-w-xl">
        <Empty title="Бүлэг олдсонгүй" text="Та энэ бүлгийн гишүүн биш эсвэл бүлэг устгагдсан." action={<Link href="/groups" className="btn btn-outline">Бүлгүүд рүү буцах</Link>} />
      </div>
    );
  if (!group) return <Spinner />;

  const blank = (status: GroupTaskStatus = 'todo'): Draft => ({ title: '', description: '', assignee_id: '', due: '', status });

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Link href="/groups" className="btn-icon h-9 w-9" aria-label="Бүлгүүд рүү буцах">
          <ArrowLeft size={18} />
        </Link>
        <div className="mr-auto min-w-[200px]">
          <h1 className="h1">{group.name}</h1>
          <div className="text-sm text-muted">
            {members.length} гишүүн · {done}/{tasks.length} ажил дууссан ({pct}%)
          </div>
        </div>
        <div className="seg" role="group" aria-label="Шүүлтүүр">
          {(
            [
              ['all', 'Бүх ажил'],
              ['mine', 'Надад оноосон'],
            ] as const
          ).map(([v, l]) => (
            <button key={v} type="button" aria-pressed={filter === v} className={`seg-btn ${filter === v ? 'seg-on' : ''}`} onClick={() => setFilter(v)}>
              {l}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-accent" onClick={() => setDraft(blank())}>
          <Plus size={16} /> Ажил нэмэх
        </button>
      </div>

      <div className="mb-6 h-2 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <span className="block h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
      </div>

      <div className="flex flex-wrap items-start gap-6">
        <div className="grid min-w-0 flex-[3_1_600px] gap-4 md:grid-cols-3">
          {GROUP_STATUSES.map((col) => {
            const items = visible.filter((t) => t.status === col.value);
            return (
              <section
                key={col.value}
                aria-label={col.label}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  const t = tasks.find((x) => x.id === dragId);
                  if (t) void setStatus(t, col.value);
                  setDragId(null);
                }}
                className="flex min-h-[200px] flex-col gap-2.5 rounded-2xl border border-line bg-side p-3"
              >
                <div className="flex items-center px-1 pt-1">
                  <h2 className="mr-auto text-sm font-bold text-head">{col.label}</h2>
                  <span className="rounded-md bg-chip px-2 py-0.5 text-xs text-soft">{items.length}</span>
                  <button type="button" aria-label={`${col.label} баганад нэмэх`} className="ml-1 rounded-md p-1 text-muted hover:text-head" onClick={() => setDraft(blank(col.value))}>
                    <Plus size={15} />
                  </button>
                </div>
                {items.map((t) => {
                  const due = dueLabel(t.due_at);
                  const late = t.status !== 'done' && due.tone === 'overdue';
                  const who = nameOf(t.assignee_id);
                  return (
                    <article
                      key={t.id}
                      draggable
                      onDragStart={() => setDragId(t.id)}
                      className={`card cursor-grab p-3.5 active:cursor-grabbing ${late ? 'border-danger' : ''}`}
                    >
                      <button
                        type="button"
                        className="block w-full text-left"
                        onClick={() => setDraft({ id: t.id, title: t.title, description: t.description ?? '', assignee_id: t.assignee_id ?? '', due: toLocalInput(t.due_at), status: t.status, created_by: t.created_by })}
                      >
                        <span className={`block text-sm font-semibold ${t.status === 'done' ? 'text-muted line-through' : 'text-head'}`}>{t.title}</span>
                        {t.description && <span className="mt-0.5 line-clamp-2 block text-xs text-soft">{t.description}</span>}
                      </button>
                      <div className="mt-2.5 flex items-center gap-2 text-xs">
                        {who ? (
                          <span className="inline-flex min-w-0 items-center gap-1.5 text-soft">
                            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accent-soft text-[10px] font-bold text-accent">{initial(who)}</span>
                            <span className="truncate">{t.assignee_id === user.id ? 'Би' : who}</span>
                          </span>
                        ) : (
                          <span className="text-muted">Хариуцагчгүй</span>
                        )}
                        {t.due_at && <span className={`ml-auto shrink-0 ${late ? 'font-semibold text-danger' : 'text-muted'}`}>{due.text}</span>}
                      </div>
                      <div className="mt-2 flex items-center gap-1">
                        <label className="sr-only" htmlFor={`st-${t.id}`}>
                          Төлөв
                        </label>
                        <select id={`st-${t.id}`} className="input h-7 flex-1 px-2 py-0 text-xs md:hidden" value={t.status} onChange={(e) => void setStatus(t, e.target.value as GroupTaskStatus)}>
                          {GROUP_STATUSES.map((s) => (
                            <option key={s.value} value={s.value}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                        {isLeader && t.assignee_id && t.status !== 'done' && t.assignee_id !== user.id && (
                          <button type="button" onClick={() => nudge(t)} className={`ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] ${late ? 'bg-accent-soft text-head' : 'text-muted hover:text-head'}`}>
                            <BellRing size={12} aria-hidden="true" /> Сануулах
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
                {items.length === 0 && <p className="px-1 py-4 text-center text-xs text-muted">Энд чирж оруулна</p>}
              </section>
            );
          })}
        </div>

        <aside className="flex min-w-0 flex-[1_1_280px] flex-col gap-6">
          <section aria-labelledby="g-invite" className="card px-5 py-5">
            <h2 id="g-invite" className="section-title mb-3">
              Урилга
            </h2>
            <div className="flex items-center gap-2">
              <span className="flex-1 rounded-xl bg-chip py-2.5 text-center font-display text-2xl font-bold tracking-[0.3em] text-head">{group.invite_code}</span>
              <button type="button" className="btn btn-outline h-12" onClick={copyInvite}>
                <Copy size={15} /> Холбоос
              </button>
            </div>
            <p className="mt-2 text-xs text-muted">Кодыг эсвэл холбоосыг багийнхандаа илгээнэ.</p>
          </section>

          <section aria-labelledby="g-members" className="card px-5 py-5">
            <h2 id="g-members" className="section-title mb-2">
              Гишүүд
            </h2>
            {members.map((m) => {
              const mine = tasks.filter((t) => t.assignee_id === m.user_id);
              const md = mine.filter((t) => t.status === 'done').length;
              const leader = m.user_id === group.leader_id;
              const nm = m.profiles?.full_name || 'Гишүүн';
              return (
                <div key={m.user_id} className="group flex items-center gap-3 border-t border-line2 py-2.5 first:border-0">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-bold text-accent">{initial(nm)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1 truncate text-sm font-semibold text-head">
                      {nm}
                      {m.user_id === user.id && <span className="font-normal text-muted">(та)</span>}
                      {leader && <Crown size={13} className="text-accent" aria-label="Ахлагч" />}
                    </span>
                    <span className="block text-xs text-muted">
                      {md}/{mine.length} ажил
                    </span>
                  </span>
                  {isLeader && !leader && (
                    <span className="flex gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
                      <button type="button" className="rounded-md p-1.5 text-muted hover:text-head" title="Ахлагч болгох" aria-label={`${nm}-г ахлагч болгох`} onClick={() => rpc('transfer_leadership', m.user_id, `${nm}-д ахлагчийн эрхийг шилжүүлэх үү?`)}>
                        <Crown size={14} />
                      </button>
                      <button type="button" className="rounded-md p-1.5 text-muted hover:text-danger" title="Хасах" aria-label={`${nm}-г хасах`} onClick={() => rpc('remove_member', m.user_id, `${nm}-г бүлгээс хасах уу?`)}>
                        <UserMinus size={14} />
                      </button>
                    </span>
                  )}
                </div>
              );
            })}
            <button type="button" className="mt-3 inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-danger" onClick={leave}>
              <LogOut size={14} /> Бүлгээс гарах
            </button>
          </section>

          <section aria-labelledby="g-notes" className="card px-5 py-5">
            <div className="mb-2 flex items-center">
              <h2 id="g-notes" className="section-title mr-auto">
                Хуваалцсан тэмдэглэл
              </h2>
              <button type="button" aria-label="Бүлгийн тэмдэглэл нэмэх" className="btn-icon h-8 w-8 bg-chip" onClick={newNote}>
                <Plus size={16} />
              </button>
            </div>
            {notes.length === 0 ? (
              <p className="py-2 text-sm text-muted">Хурлын тэмдэглэл, ажлын хуваарилалтаа энд хамтдаа бичээрэй.</p>
            ) : (
              notes.map((n) => (
                <Link key={n.id} href={`/notes/${n.id}`} className="flex items-start gap-2.5 border-t border-line2 py-2.5 first:border-0">
                  <FileText size={15} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-head">{n.title}</span>
                    <span className="block truncate text-xs text-muted">{blocksPreview(n.blocks, 60) || formatDateTime(n.updated_at)}</span>
                  </span>
                </Link>
              ))
            )}
          </section>
        </aside>
      </div>

      <Modal open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? 'Ажил засах' : 'Бүлгийн ажил нэмэх'}>
        {draft && (
          <form onSubmit={saveTask} className="flex flex-col gap-4">
            <label className="label">
              Гарчиг
              <input className="input" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} required maxLength={200} placeholder="Жишээ нь: Оролцогч талуудын шинжилгээ бичих" />
            </label>
            <label className="label">
              Тайлбар
              <textarea className="textarea" rows={3} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="label">
                Хариуцагч
                <select className="input" value={draft.assignee_id} onChange={(e) => setDraft({ ...draft, assignee_id: e.target.value })}>
                  <option value="">— Оноогоогүй —</option>
                  {members.map((m) => (
                    <option key={m.user_id} value={m.user_id}>
                      {m.profiles?.full_name || 'Гишүүн'}
                      {m.user_id === user.id ? ' (та)' : ''}
                    </option>
                  ))}
                </select>
              </label>
              <label className="label">
                Төлөв
                <select className="input" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as GroupTaskStatus })}>
                  {GROUP_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="label">
              Дуусах хугацаа
              <input className="input" type="datetime-local" value={draft.due} onChange={(e) => setDraft({ ...draft, due: e.target.value })} />
            </label>
            <p className="text-xs text-muted">Хариуцагчид өөрийн сануулгын тохиргооны дагуу (анхдагч: 3 өдөр, 1 өдөр, 3 цагийн өмнө) автоматаар сануулга очно.</p>
            <div className="flex gap-2.5">
              <button type="submit" disabled={busy} className="btn btn-primary flex-1">
                Хадгалах
              </button>
              {draft.id && (isLeader || draft.created_by === user.id) && (
                <button type="button" className="btn btn-danger" onClick={deleteTask}>
                  Устгах
                </button>
              )}
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
