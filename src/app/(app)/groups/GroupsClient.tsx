'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Crown, LogIn, Plus, Users } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { mnError } from '@/lib/hooks';
import { isPremium } from '@/lib/profile';
import { useApp } from '@/components/app-context';
import { Empty, Modal, PageHeader, Spinner } from '@/components/ui';

type Row = {
  id: string;
  name: string;
  leader_id: string;
  group_members: { count: number }[];
  group_tasks: { status: string; due_at: string | null }[];
};

/** FR-20: бүлэг үүсгэх, кодоор нэгдэх */
export default function GroupsClient({ joinCode }: { joinCode: string }) {
  const supabase = createClient();
  const router = useRouter();
  const { user, profile, toast } = useApp();
  const [groups, setGroups] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<'create' | 'join' | null>(joinCode ? 'join' : null);
  const [name, setName] = useState('');
  const [code, setCode] = useState(joinCode.toUpperCase());
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('groups').select('id, name, leader_id, group_members(count), group_tasks(status, due_at)').order('created_at');
    if (error) toast(mnError(error), 'error');
    setGroups((data ?? []) as unknown as Row[]);
    setLoading(false);
  }, [supabase, toast]);
  useEffect(() => {
    void load();
  }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { data, error } = await supabase.rpc('create_group', { p_name: name });
    setBusy(false);
    if (error) return toast(mnError(error), 'error');
    toast('Бүлэг үүслээ. Урилгын кодоо найзууддаа илгээгээрэй.');
    router.push(`/groups/${data as string}`);
  }

  async function join(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { data, error } = await supabase.rpc('join_group', { p_code: code });
    setBusy(false);
    if (error) return toast(mnError(error), 'error');
    toast('Бүлэгт нэгдлээ');
    router.push(`/groups/${data as string}`);
  }

  const limitReached = !isPremium(profile) && groups.length >= 3;

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Бүлгүүд" sub="Багийн даалгавраа хамтдаа төлөвлөж, хуваарилж, хянаарай">
        <button type="button" className="btn btn-outline" onClick={() => setModal('join')}>
          <LogIn size={15} /> Кодоор нэгдэх
        </button>
        <button type="button" className="btn btn-accent" onClick={() => setModal('create')} disabled={limitReached} title={limitReached ? 'Үнэгүй хувилбарт 3 бүлэг хүртэл' : undefined}>
          <Plus size={16} /> Бүлэг үүсгэх
        </button>
      </PageHeader>

      {limitReached && <p className="mb-4 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-soft">Үнэгүй хувилбарт 3 хүртэл бүлэгт хамрагдана. <Link href="/billing" className="font-semibold text-accent">Premium</Link>-д хязгааргүй.</p>}

      {loading ? (
        <Spinner />
      ) : groups.length === 0 ? (
        <div className="card">
          <Empty
            title="Та одоогоор бүлэгт хамрагдаагүй байна"
            text="Бүлэг үүсгээд 6 оронтой урилгын кодыг багийнхандаа илгээх, эсвэл авсан кодоороо нэгдээрэй."
            action={
              <div className="flex gap-2">
                <button type="button" className="btn btn-outline" onClick={() => setModal('join')}>
                  Кодоор нэгдэх
                </button>
                <button type="button" className="btn btn-primary" onClick={() => setModal('create')}>
                  Бүлэг үүсгэх
                </button>
              </div>
            }
          />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {groups.map((g) => {
            const total = g.group_tasks.length;
            const done = g.group_tasks.filter((t) => t.status === 'done').length;
            const late = g.group_tasks.filter((t) => t.status !== 'done' && t.due_at && new Date(t.due_at) < new Date()).length;
            const pct = total ? Math.round((done / total) * 100) : 0;
            return (
              <Link key={g.id} href={`/groups/${g.id}`} className="card flex flex-col gap-3 p-5 transition hover:border-accent-line">
                <div className="flex items-center gap-2">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent-soft font-display text-lg font-bold text-accent">{g.name.trim().charAt(0).toUpperCase()}</span>
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-semibold text-head">{g.name}</h2>
                    <div className="flex items-center gap-1.5 text-xs text-muted">
                      <Users size={12} aria-hidden="true" /> {g.group_members[0]?.count ?? 1} гишүүн
                      {g.leader_id === user.id && (
                        <span className="inline-flex items-center gap-1 text-accent">
                          · <Crown size={12} aria-hidden="true" /> Ахлагч
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex text-xs text-soft">
                    <span className="mr-auto">
                      {done}/{total} ажил дууссан
                    </span>
                    {late > 0 && <span className="font-semibold text-danger">{late} хоцорсон</span>}
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-line">
                    <span className="block h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <Modal open={modal === 'create'} onClose={() => setModal(null)} title="Бүлэг үүсгэх">
        <form onSubmit={create} className="flex flex-col gap-4">
          <label className="label">
            Бүлгийн нэр
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} placeholder="Жишээ нь: ISA332 — Бие даалтын баг" />
          </label>
          <p className="text-sm text-muted">Та бүлгийн ахлагч болно: гишүүн хасах, ажил хуваарилах, хоцорсон гишүүнд сануулга илгээх эрхтэй.</p>
          <button type="submit" disabled={busy || !name.trim()} className="btn btn-primary">
            Үүсгэх
          </button>
        </form>
      </Modal>

      <Modal open={modal === 'join'} onClose={() => setModal(null)} title="Урилгын кодоор нэгдэх">
        <form onSubmit={join} className="flex flex-col gap-4">
          <label className="label">
            Урилгын код
            <input
              className="input text-center font-display text-2xl font-bold uppercase tracking-[0.3em]"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              required
              maxLength={6}
              placeholder="A1B2C3"
              autoComplete="off"
            />
          </label>
          <button type="submit" disabled={busy || code.length < 6} className="btn btn-primary">
            Нэгдэх
          </button>
        </form>
      </Modal>
    </div>
  );
}
