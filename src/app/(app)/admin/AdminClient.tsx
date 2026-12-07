'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { mnError } from '@/lib/hooks';
import { newBlockId } from '@/lib/blocks';
import { fmtMinutes, formatDateTime } from '@/lib/date';
import type { Announcement, Block, BlockType, Feedback, NoteTemplate, Profile } from '@/lib/types';
import { useApp } from '@/components/app-context';
import { Modal, PageHeader, Spinner } from '@/components/ui';

type Stats = {
  total_users: number;
  active_30d: number;
  new_7d: number;
  reminders_due_30d: number;
  reminders_sent_30d: number;
  tasks_total: number;
  focus_minutes_30d: number;
  feedback_open: number;
};
type Tab = 'users' | 'feedback' | 'announcements' | 'templates';
type FeedbackRow = Feedback & { profiles: { full_name: string | null } | null };

const PREFIX: [string, BlockType][] = [
  ['## ', 'h2'],
  ['# ', 'h1'],
  ['- ', 'bullet'],
  ['[] ', 'todo'],
  ['> ', 'quote'],
];
const toText = (blocks: Block[]) => blocks.map((b) => (PREFIX.find(([, t]) => t === b.type)?.[0] ?? '') + b.text).join('\n');
const toBlocks = (text: string): Block[] =>
  text.split('\n').map((line) => {
    const hit = PREFIX.find(([p]) => line.startsWith(p));
    return { id: newBlockId(), type: hit?.[1] ?? 'p', text: hit ? line.slice(hit[0].length) : line };
  });

/** FR-30–34: админы самбар */
export default function AdminClient() {
  const supabase = createClient();
  const { user, toast } = useApp();
  const [stats, setStats] = useState<Stats | null>(null);
  const [tab, setTab] = useState<Tab>('users');
  const [users, setUsers] = useState<Profile[]>([]);
  const [q, setQ] = useState('');
  const [feedback, setFeedback] = useState<FeedbackRow[]>([]);
  const [anns, setAnns] = useState<Announcement[]>([]);
  const [annText, setAnnText] = useState('');
  const [templates, setTemplates] = useState<NoteTemplate[]>([]);
  const [tpl, setTpl] = useState<{ id?: string; name: string; text: string } | null>(null);

  const load = useCallback(async () => {
    const [s, u, f, a, t] = await Promise.all([
      supabase.rpc('admin_stats'),
      supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(500),
      supabase.from('feedback').select('*, profiles(full_name)').order('created_at', { ascending: false }).limit(200),
      supabase.from('announcements').select('*').order('created_at', { ascending: false }),
      supabase.from('note_templates').select('*').order('created_at'),
    ]);
    if (s.error) toast(mnError(s.error), 'error');
    setStats((s.data as Stats) ?? null);
    setUsers((u.data ?? []) as Profile[]);
    setFeedback((f.data ?? []) as unknown as FeedbackRow[]);
    setAnns((a.data ?? []) as Announcement[]);
    setTemplates((t.data ?? []) as NoteTemplate[]);
  }, [supabase, toast]);
  useEffect(() => {
    void load();
  }, [load]);

  async function updateUser(id: string, patch: Partial<Profile>) {
    if (id === user.id && (patch.suspended || patch.role === 'student')) {
      if (!window.confirm('Өөрийнхөө эрхийг өөрчлөх гэж байна. Итгэлтэй байна уу?')) return;
    }
    setUsers((xs) => xs.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    const { error } = await supabase.from('profiles').update(patch).eq('id', id);
    if (error) {
      toast(mnError(error), 'error');
      void load();
    }
  }

  async function setFbStatus(id: string, status: Feedback['status']) {
    setFeedback((xs) => xs.map((x) => (x.id === id ? { ...x, status } : x)));
    const { error } = await supabase.from('feedback').update({ status }).eq('id', id);
    if (error) toast(mnError(error), 'error');
  }

  async function addAnn(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from('announcements').insert({ message: annText.trim() });
    if (error) return toast(mnError(error), 'error');
    setAnnText('');
    void load();
    toast('Мэдэгдэл бүх хэрэглэгчид харагдана');
  }
  async function toggleAnn(a: Announcement) {
    const { error } = await supabase.from('announcements').update({ active: !a.active }).eq('id', a.id);
    if (error) return toast(mnError(error), 'error');
    void load();
  }
  async function deleteAnn(id: string) {
    if (!window.confirm('Мэдэгдлийг устгах уу?')) return;
    await supabase.from('announcements').delete().eq('id', id);
    void load();
  }

  async function saveTpl(e: React.FormEvent) {
    e.preventDefault();
    if (!tpl) return;
    const row = { name: tpl.name.trim(), blocks: toBlocks(tpl.text) };
    const { error } = tpl.id ? await supabase.from('note_templates').update(row).eq('id', tpl.id) : await supabase.from('note_templates').insert(row);
    if (error) return toast(mnError(error), 'error');
    setTpl(null);
    void load();
  }
  async function deleteTpl() {
    if (!tpl?.id || !window.confirm('Загварыг устгах уу?')) return;
    await supabase.from('note_templates').delete().eq('id', tpl.id);
    setTpl(null);
    void load();
  }

  const shownUsers = useMemo(() => {
    const term = q.trim().toLowerCase();
    return users.filter((u) => !term || (u.full_name ?? '').toLowerCase().includes(term) || (u.school ?? '').toLowerCase().includes(term));
  }, [users, q]);

  const reminderRate = stats && stats.reminders_due_30d ? Math.round((stats.reminders_sent_30d / stats.reminders_due_30d) * 100) : null;
  const kpis = stats
    ? [
        { l: 'Нийт хэрэглэгч', v: stats.total_users, s: `+${stats.new_7d} сүүлийн 7 хоногт` },
        { l: 'Сарын идэвхтэй (MAU)', v: stats.active_30d, s: stats.total_users ? `${Math.round((stats.active_30d / stats.total_users) * 100)}% нь идэвхтэй` : '' },
        { l: 'Сануулга хүргэлт', v: reminderRate === null ? '—' : `${reminderRate}%`, s: `${stats.reminders_sent_30d}/${stats.reminders_due_30d} (30 өдөр)` },
        { l: 'Төвлөрсөн хугацаа', v: fmtMinutes(stats.focus_minutes_30d), s: `${stats.tasks_total} ажил бүртгэгдсэн` },
      ]
    : [];

  const TABS: [Tab, string, number?][] = [
    ['users', 'Хэрэглэгчид', users.length],
    ['feedback', 'Санал хүсэлт', stats?.feedback_open],
    ['announcements', 'Мэдэгдэл'],
    ['templates', 'Загварууд', templates.length],
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Админ" sub="Хэрэглэгч, санал хүсэлт, системийн мэдэгдэл, загварын сан" />
      {!stats ? (
        <Spinner />
      ) : (
        <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {kpis.map((k) => (
            <div key={k.l} className="card px-5 py-4">
              <div className="text-xs text-muted">{k.l}</div>
              <div className="mt-1 font-display text-[26px] font-bold text-head">{k.v}</div>
              <div className="text-xs text-soft">{k.s}</div>
            </div>
          ))}
        </div>
      )}

      <div className="mb-5 flex gap-1 overflow-x-auto border-b border-line" role="tablist">
        {TABS.map(([t, l, n]) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm ${tab === t ? 'border-accent font-semibold text-head' : 'border-transparent text-soft hover:text-head'}`}>
            {l}
            {n ? <span className="ml-1.5 rounded-md bg-chip px-1.5 text-xs">{n}</span> : null}
          </button>
        ))}
      </div>

      {tab === 'users' && (
        <section className="card p-5">
          <label className="relative mb-3 block max-w-xs">
            <span className="sr-only">Хэрэглэгч хайх</span>
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input className="input pl-9" placeholder="Нэр, сургуулиар хайх…" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th className="py-2 font-medium">Хэрэглэгч</th>
                  <th className="py-2 font-medium">Бүртгүүлсэн</th>
                  <th className="py-2 font-medium">Сүүлд</th>
                  <th className="py-2 font-medium">Багц</th>
                  <th className="py-2 font-medium">Эрх</th>
                  <th className="py-2 text-right font-medium">Төлөв</th>
                </tr>
              </thead>
              <tbody>
                {shownUsers.map((u) => (
                  <tr key={u.id} className="border-t border-line2">
                    <td className="py-2.5">
                      <div className="font-semibold text-head">{u.full_name || '—'}</div>
                      <div className="text-xs text-muted">{[u.school, u.major].filter(Boolean).join(' · ')}</div>
                    </td>
                    <td className="py-2.5 text-xs text-soft">{formatDateTime(u.created_at)}</td>
                    <td className="py-2.5 text-xs text-soft">{u.last_seen_at ? formatDateTime(u.last_seen_at) : '—'}</td>
                    <td className="py-2.5">
                      <select aria-label="Багц" className="input h-8 w-auto py-0 text-xs" value={u.plan} onChange={(e) => updateUser(u.id, { plan: e.target.value as Profile['plan'] })}>
                        <option value="free">Үнэгүй</option>
                        <option value="premium">Premium</option>
                      </select>
                    </td>
                    <td className="py-2.5">
                      <select aria-label="Эрх" className="input h-8 w-auto py-0 text-xs" value={u.role} onChange={(e) => updateUser(u.id, { role: e.target.value as Profile['role'] })}>
                        <option value="student">Оюутан</option>
                        <option value="admin">Админ</option>
                      </select>
                    </td>
                    <td className="py-2.5 text-right">
                      <button type="button" onClick={() => updateUser(u.id, { suspended: !u.suspended })} className={`chip ${u.suspended ? 'border-danger text-danger' : 'chip-off'}`}>
                        {u.suspended ? 'Түдгэлзсэн' : 'Идэвхтэй'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'feedback' && (
        <section className="card p-5">
          {feedback.length === 0 && <p className="py-6 text-center text-sm text-muted">Санал хүсэлт алга</p>}
          {feedback.map((f) => (
            <div key={f.id} className="flex flex-wrap items-start gap-3 border-t border-line2 py-3 first:border-0">
              <div className="min-w-[240px] flex-1">
                <p className="text-sm text-text">{f.message}</p>
                <p className="mt-1 text-xs text-muted">
                  {f.profiles?.full_name ?? 'Устгагдсан хэрэглэгч'} · {formatDateTime(f.created_at)}
                </p>
              </div>
              <select aria-label="Төлөв" className="input h-8 w-auto py-0 text-xs" value={f.status} onChange={(e) => setFbStatus(f.id, e.target.value as Feedback['status'])}>
                <option value="new">Шинэ</option>
                <option value="reviewing">Хянаж байна</option>
                <option value="resolved">Шийдвэрлэсэн</option>
              </select>
            </div>
          ))}
        </section>
      )}

      {tab === 'announcements' && (
        <section className="card p-5">
          <form onSubmit={addAnn} className="mb-4 flex flex-wrap gap-2">
            <label className="sr-only" htmlFor="ann">
              Шинэ мэдэгдэл
            </label>
            <input id="ann" className="input min-w-[240px] flex-1" value={annText} onChange={(e) => setAnnText(e.target.value)} placeholder="Жишээ нь: Шалгалтын 7 хоногт амжилт хүсье! Шинэ загварууд нэмэгдлээ." required maxLength={300} />
            <button type="submit" className="btn btn-primary">
              Нийтлэх
            </button>
          </form>
          <p className="mb-2 text-xs text-muted">Хамгийн сүүлийн идэвхтэй мэдэгдэл бүх хэрэглэгчийн дээд хэсэгт харагдана.</p>
          {anns.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center gap-3 border-t border-line2 py-3">
              <span className={`min-w-[200px] flex-1 text-sm ${a.active ? 'text-head' : 'text-muted line-through'}`}>{a.message}</span>
              <span className="text-xs text-muted">{formatDateTime(a.created_at)}</span>
              <button type="button" className={`chip ${a.active ? 'chip-on' : 'chip-off'}`} onClick={() => toggleAnn(a)}>
                {a.active ? 'Идэвхтэй' : 'Нуусан'}
              </button>
              <button type="button" className="text-xs text-muted hover:text-danger" onClick={() => deleteAnn(a.id)}>
                Устгах
              </button>
            </div>
          ))}
        </section>
      )}

      {tab === 'templates' && (
        <section className="card p-5">
          <button type="button" className="btn btn-outline mb-3" onClick={() => setTpl({ name: '', text: '# Гарчиг\n- ' })}>
            <Plus size={15} /> Загвар нэмэх
          </button>
          {templates.map((t) => (
            <button key={t.id} type="button" onClick={() => setTpl({ id: t.id, name: t.name, text: toText(t.blocks) })} className="flex w-full items-center gap-3 border-t border-line2 py-3 text-left">
              <span className="flex-1 font-semibold text-head">{t.name}</span>
              <span className="text-xs text-muted">{t.blocks.length} блок</span>
            </button>
          ))}
        </section>
      )}

      <Modal open={!!tpl} onClose={() => setTpl(null)} title={tpl?.id ? 'Загвар засах' : 'Шинэ загвар'} wide>
        {tpl && (
          <form onSubmit={saveTpl} className="flex flex-col gap-4">
            <label className="label">
              Нэр
              <input className="input" value={tpl.name} onChange={(e) => setTpl({ ...tpl, name: e.target.value })} required maxLength={80} />
            </label>
            <label className="label">
              Агуулга (мөр бүр нэг блок: «# » гарчиг, «## » дэд гарчиг, «- » жагсаалт, «[] » хийх ажил, «&gt; » ишлэл)
              <textarea className="textarea font-mono text-[13px]" rows={12} value={tpl.text} onChange={(e) => setTpl({ ...tpl, text: e.target.value })} />
            </label>
            <div className="flex gap-2.5">
              <button type="submit" className="btn btn-primary flex-1">
                Хадгалах
              </button>
              {tpl.id && (
                <button type="button" className="btn btn-danger" onClick={deleteTpl}>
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
