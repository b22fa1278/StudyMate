'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { mnError } from '@/lib/hooks';
import { newBlockId } from '@/lib/blocks';
import { fmtMinutes, formatDateTime } from '@/lib/date';
import type { Announcement, Block, BlockType, Feedback, NoteTemplate, Order, Plan, Profile } from '@/lib/types';
import { categoryLabel, formatMnt, TEMPLATE_CATEGORIES } from '@/lib/format';
import { BarChart, SplitBar } from '@/components/charts';
import ImageUpload from '@/components/ImageUpload';
import { StatusBadge } from '../billing/BillingClient';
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
  premium_users: number;
  revenue_30d: number;
  revenue_total: number;
  orders_paid: number;
  orders_pending: number;
};
type Daily = { day: string; signups: number; orders: number; revenue: number };
type Tab = 'orders' | 'users' | 'plans' | 'feedback' | 'announcements' | 'templates';
type OrderRow = Order & { plans: { name: string } | null; profiles: { full_name: string | null } | null };
type TplDraft = { id?: string; name: string; text: string; category: string; description: string; is_premium: boolean; cover_url: string | null };
const ORDERS_PAGE = 15;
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
  const [tab, setTab] = useState<Tab>('orders');
  const [daily, setDaily] = useState<Daily[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [planDraft, setPlanDraft] = useState<(Plan & { isNew?: boolean }) | null>(null);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [orderTotal, setOrderTotal] = useState(0);
  const [orderPage, setOrderPage] = useState(1);
  const [orderStatus, setOrderStatus] = useState<'all' | Order['status']>('all');
  const [users, setUsers] = useState<Profile[]>([]);
  const [q, setQ] = useState('');
  const [feedback, setFeedback] = useState<FeedbackRow[]>([]);
  const [anns, setAnns] = useState<Announcement[]>([]);
  const [annText, setAnnText] = useState('');
  const [templates, setTemplates] = useState<NoteTemplate[]>([]);
  const [tpl, setTpl] = useState<TplDraft | null>(null);

  const load = useCallback(async () => {
    const [s, u, f, a, t, d, p] = await Promise.all([
      supabase.rpc('admin_stats'),
      supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(500),
      supabase.from('feedback').select('*, profiles(full_name)').order('created_at', { ascending: false }).limit(200),
      supabase.from('announcements').select('*').order('created_at', { ascending: false }),
      supabase.from('note_templates').select('*').order('created_at'),
      supabase.rpc('admin_daily', { p_days: 30 }),
      supabase.from('plans').select('*').order('sort'),
    ]);
    setDaily((d.data ?? []) as Daily[]);
    setPlans((p.data ?? []) as Plan[]);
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

  // Захиалгууд: серверт шүүж, хуудаслана (range + count)
  const loadOrders = useCallback(async () => {
    let query = supabase.from('orders').select('*, plans(name), profiles(full_name)', { count: 'exact' }).order('created_at', { ascending: false });
    if (orderStatus !== 'all') query = query.eq('status', orderStatus);
    const from = (orderPage - 1) * ORDERS_PAGE;
    const { data, count, error } = await query.range(from, from + ORDERS_PAGE - 1);
    if (error) toast(mnError(error), 'error');
    setOrders((data ?? []) as unknown as OrderRow[]);
    setOrderTotal(count ?? 0);
  }, [supabase, orderStatus, orderPage, toast]);
  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  async function savePlan(e: React.FormEvent) {
    e.preventDefault();
    if (!planDraft) return;
    const { isNew, created_at: _c, ...row } = planDraft as Plan & { isNew?: boolean; created_at?: string };
    if (!/^[a-z0-9_]{3,40}$/.test(row.id)) return toast('ID нь жижиг латин үсэг, тоо, _ (3-40 тэмдэгт)', 'error');
    if (!row.name.trim() || row.price < 100 || row.duration_days < 1) return toast('Нэр, үнэ (≥ ₮100), хугацаа (≥ 1 өдөр)-г зөв оруулна уу', 'error');
    const { error } = isNew ? await supabase.from('plans').insert(row) : await supabase.from('plans').update(row).eq('id', row.id);
    if (error) return toast(mnError(error), 'error');
    toast('Багц хадгалагдлаа');
    setPlanDraft(null);
    void load();
  }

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
    if (tpl.name.trim().length < 2) return toast('Загварын нэр 2-оос дээш тэмдэгт байна', 'error');
    const row = { name: tpl.name.trim(), blocks: toBlocks(tpl.text), category: tpl.category, description: tpl.description.trim() || null, is_premium: tpl.is_premium, cover_url: tpl.cover_url };
    const { error } = tpl.id ? await supabase.from('note_templates').update(row).eq('id', tpl.id) : await supabase.from('note_templates').insert(row);
    if (error) return toast(mnError(error), 'error');
    setTpl(null);
    void load();
  }
  async function deleteTpl() {
    if (!tpl?.id || !window.confirm(`«${tpl.name}» загварыг устгах уу? Буцаах боломжгүй.`)) return;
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
        { l: 'Орлого (30 өдөр)', v: formatMnt(stats.revenue_30d), s: `Нийт ${formatMnt(stats.revenue_total)} · ${stats.orders_paid} төлбөр` },
        { l: 'Premium хэрэглэгч', v: stats.premium_users, s: stats.total_users ? `${Math.round((stats.premium_users / stats.total_users) * 100)}% хөрвүүлэлт` : '' },
        { l: 'Сануулга хүргэлт', v: reminderRate === null ? '—' : `${reminderRate}%`, s: `${stats.reminders_sent_30d}/${stats.reminders_due_30d} (30 өдөр)` },
        { l: 'Төвлөрсөн хугацаа', v: fmtMinutes(stats.focus_minutes_30d), s: `${stats.tasks_total} ажил бүртгэгдсэн` },
      ]
    : [];
  const dayLabel = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
  const orderPages = Math.max(1, Math.ceil(orderTotal / ORDERS_PAGE));

  const TABS: [Tab, string, number?][] = [
    ['orders', 'Захиалга', stats?.orders_pending],
    ['users', 'Хэрэглэгчид', users.length],
    ['plans', 'Багц', plans.length],
    ['feedback', 'Санал хүсэлт', stats?.feedback_open],
    ['announcements', 'Мэдэгдэл'],
    ['templates', 'Загварууд', templates.length],
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Админ" sub="Захиалга, орлого, хэрэглэгч, багц, загварын сан" />
      {!stats ? (
        <Spinner />
      ) : (
        <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
          {kpis.map((k) => (
            <div key={k.l} className="card px-5 py-4">
              <div className="text-xs text-muted">{k.l}</div>
              <div className="mt-1 font-display text-[26px] font-bold text-head">{k.v}</div>
              <div className="text-xs text-soft">{k.s}</div>
            </div>
          ))}
        </div>
      )}

      {stats && (
        <div className="mb-8 grid gap-4 lg:grid-cols-3">
          <section className="card p-5">
            <h2 className="section-title mb-3">Орлого · 30 өдөр</h2>
            <BarChart label="Өдрийн орлого" data={daily.map((d) => ({ label: dayLabel(d.day), value: d.revenue }))} format={formatMnt} />
          </section>
          <section className="card p-5">
            <h2 className="section-title mb-3">Шинэ хэрэглэгч · 30 өдөр</h2>
            <BarChart label="Өдрийн шинэ хэрэглэгч" data={daily.map((d) => ({ label: dayLabel(d.day), value: d.signups }))} color="var(--c-blue)" format={(n) => `${n} хүн`} />
          </section>
          <section className="card flex flex-col gap-6 p-5">
            <div>
              <h2 className="section-title mb-3">Захиалгын төлөв</h2>
              <SplitBar
                parts={[
                  { label: 'Төлөгдсөн', value: stats.orders_paid, color: 'var(--ok)' },
                  { label: 'Хүлээгдэж буй', value: stats.orders_pending, color: 'var(--warn)' },
                ]}
              />
            </div>
            <div>
              <h2 className="section-title mb-3">Хэрэглэгчийн багц</h2>
              <SplitBar
                parts={[
                  { label: 'Premium', value: stats.premium_users, color: 'var(--accent)' },
                  { label: 'Үнэгүй', value: stats.total_users - stats.premium_users, color: 'var(--c-slate)' },
                ]}
              />
            </div>
          </section>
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

      {tab === 'orders' && (
        <section className="card p-5">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {(['all', 'pending', 'paid', 'cancelled'] as const).map((st) => (
              <button
                key={st}
                type="button"
                aria-pressed={orderStatus === st}
                onClick={() => {
                  setOrderStatus(st);
                  setOrderPage(1);
                }}
                className={`chip ${orderStatus === st ? 'chip-on' : 'chip-off'}`}
              >
                {{ all: 'Бүгд', pending: 'Хүлээгдэж буй', paid: 'Төлөгдсөн', cancelled: 'Цуцлагдсан' }[st]}
              </button>
            ))}
            <span className="ml-auto text-xs text-muted">{orderTotal} захиалга</span>
          </div>
          {orders.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">Энэ төлөвт захиалга алга</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted">
                    <th className="py-2 font-medium">Дугаар</th>
                    <th className="py-2 font-medium">Хэрэглэгч</th>
                    <th className="py-2 font-medium">Багц</th>
                    <th className="py-2 font-medium">Үүссэн</th>
                    <th className="py-2 font-medium">Төлсөн</th>
                    <th className="py-2 text-right font-medium">Дүн</th>
                    <th className="py-2 text-right font-medium">Төлөв</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id} className="border-t border-line2">
                      <td className="py-2.5 font-mono text-xs text-soft">{o.id.slice(0, 8).toUpperCase()}</td>
                      <td className="py-2.5 text-head">{o.profiles?.full_name ?? '—'}</td>
                      <td className="py-2.5 text-soft">{o.plans?.name ?? o.plan_id}</td>
                      <td className="py-2.5 text-xs text-soft">{formatDateTime(o.created_at)}</td>
                      <td className="py-2.5 text-xs text-soft">{o.paid_at ? formatDateTime(o.paid_at) : '—'}</td>
                      <td className="py-2.5 text-right font-semibold text-head">{formatMnt(o.amount)}</td>
                      <td className="py-2.5 text-right">
                        <StatusBadge status={o.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {orderPages > 1 && (
            <nav aria-label="Захиалгын хуудаслалт" className="mt-4 flex items-center justify-end gap-2 text-sm">
              <button type="button" className="btn-icon h-8 w-8" aria-label="Өмнөх" disabled={orderPage <= 1} onClick={() => setOrderPage((p) => p - 1)}>
                <ChevronLeft size={15} />
              </button>
              <span className="text-muted">
                {orderPage} / {orderPages}
              </span>
              <button type="button" className="btn-icon h-8 w-8" aria-label="Дараах" disabled={orderPage >= orderPages} onClick={() => setOrderPage((p) => p + 1)}>
                <ChevronRight size={15} />
              </button>
            </nav>
          )}
        </section>
      )}

      {tab === 'plans' && (
        <section className="card p-5">
          <button type="button" className="btn btn-outline mb-3" onClick={() => setPlanDraft({ id: '', name: '', description: '', price: 4900, duration_days: 30, active: true, sort: plans.length + 1, isNew: true })}>
            <Plus size={15} /> Багц нэмэх
          </button>
          {plans.map((p) => (
            <button key={p.id} type="button" onClick={() => setPlanDraft(p)} className="flex w-full flex-wrap items-center gap-3 border-t border-line2 py-3 text-left">
              <span className="min-w-[160px] flex-1">
                <span className="block font-semibold text-head">{p.name}</span>
                <span className="block text-xs text-muted">
                  {p.id} · {p.duration_days} хоног
                </span>
              </span>
              <span className="font-semibold text-head">{formatMnt(p.price)}</span>
              <span className={`chip ${p.active ? 'chip-on' : 'chip-off'}`}>{p.active ? 'Идэвхтэй' : 'Нуусан'}</span>
            </button>
          ))}
          <p className="mt-3 text-xs text-muted">Үнэ өөрчлөхөд өмнөх захиалгын дүн өөрчлөгдөхгүй (захиалга үүсэх үеийн үнэ хадгалагддаг). Устгахын оронд «Нуусан» болгоно — хуучин захиалгууд багцаа заасан хэвээр үлдэнэ.</p>
        </section>
      )}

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
          <button type="button" className="btn btn-outline mb-3" onClick={() => setTpl({ name: '', text: '# Гарчиг\n- ', category: 'study', description: '', is_premium: false, cover_url: null })}>
            <Plus size={15} /> Загвар нэмэх
          </button>
          {templates.map((t) => (
            <button key={t.id} type="button" onClick={() => setTpl({ id: t.id, name: t.name, text: toText(t.blocks), category: t.category, description: t.description ?? '', is_premium: t.is_premium, cover_url: t.cover_url })} className="flex w-full items-center gap-3 border-t border-line2 py-3 text-left">
              <span className="flex-1 font-semibold text-head">{t.name}</span>
              <span className="text-xs text-muted">{categoryLabel(t.category)} · {t.uses} ашиглалт</span>
              {t.is_premium && <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-on-accent">Premium</span>}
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
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="label">
                Ангилал
                <select className="input" value={tpl.category} onChange={(e) => setTpl({ ...tpl, category: e.target.value })}>
                  {TEMPLATE_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2.5 self-end pb-2.5 text-sm text-head">
                <input type="checkbox" className="h-4 w-4 accent-[var(--accent)]" checked={tpl.is_premium} onChange={(e) => setTpl({ ...tpl, is_premium: e.target.checked })} />
                Premium загвар (зөвхөн төлсөн хэрэглэгчид)
              </label>
            </div>
            <label className="label">
              Тайлбар (каталогт харагдана)
              <input className="input" value={tpl.description} onChange={(e) => setTpl({ ...tpl, description: e.target.value })} maxLength={200} />
            </label>
            <ImageUpload bucket="template-covers" folder="covers" currentUrl={tpl.cover_url} maxMb={3} shape="wide" label="Нүүр зураг" onSaved={(url) => setTpl((x) => (x ? { ...x, cover_url: url } : x))} />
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

      <Modal open={!!planDraft} onClose={() => setPlanDraft(null)} title={planDraft?.isNew ? 'Шинэ багц' : 'Багц засах'}>
        {planDraft && (
          <form onSubmit={savePlan} className="flex flex-col gap-4">
            <label className="label">
              ID (өөрчлөгдөхгүй)
              <input className="input font-mono" value={planDraft.id} onChange={(e) => setPlanDraft({ ...planDraft, id: e.target.value.trim() })} readOnly={!planDraft.isNew} placeholder="premium_year" required />
            </label>
            <label className="label">
              Нэр
              <input className="input" value={planDraft.name} onChange={(e) => setPlanDraft({ ...planDraft, name: e.target.value })} maxLength={60} required />
            </label>
            <label className="label">
              Тайлбар
              <input className="input" value={planDraft.description ?? ''} onChange={(e) => setPlanDraft({ ...planDraft, description: e.target.value })} maxLength={120} />
            </label>
            <div className="grid grid-cols-2 gap-4">
              <label className="label">
                Үнэ (₮)
                <input className="input" type="number" min={100} step={100} value={planDraft.price} onChange={(e) => setPlanDraft({ ...planDraft, price: Number(e.target.value) })} required />
              </label>
              <label className="label">
                Хугацаа (өдөр)
                <input className="input" type="number" min={1} max={730} value={planDraft.duration_days} onChange={(e) => setPlanDraft({ ...planDraft, duration_days: Number(e.target.value) })} required />
              </label>
            </div>
            <label className="flex items-center gap-2.5 text-sm text-head">
              <input type="checkbox" className="h-4 w-4 accent-[var(--accent)]" checked={planDraft.active} onChange={(e) => setPlanDraft({ ...planDraft, active: e.target.checked })} />
              Идэвхтэй (хэрэглэгчдэд харагдана)
            </label>
            <button type="submit" className="btn btn-primary">
              Хадгалах
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
}
