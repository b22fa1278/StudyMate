'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Crown, ExternalLink, RefreshCw, Smartphone } from 'lucide-react';
import QRCode from 'qrcode';
import { createClient } from '@/lib/supabase/client';
import { mnError } from '@/lib/hooks';
import { formatDateTime } from '@/lib/date';
import { formatMnt, ORDER_STATUS } from '@/lib/format';
import { isPremium } from '@/lib/profile';
import type { Order, Plan, Profile } from '@/lib/types';
import { useApp } from '@/components/app-context';
import { Empty, Modal, PageHeader, Spinner } from '@/components/ui';

type OrderRow = Order & { plans: { name: string } | null };
type CheckoutData = {
  order: { id: string; amount: number; plan_name: string };
  payment: { id: string; qr_text: string | null; qr_image: string | null; short_url: string | null; bank_urls: { name: string; logo?: string; link: string }[] };
  mock: boolean;
  provider?: 'botxon' | 'mock' | 'qpay';
};

const FEATURES: [string, boolean, boolean][] = [
  ['Хуваарь, ажил, сануулга, тэмдэглэл', true, true],
  ['Pomodoro, ахицын тайлан', true, true],
  ['Бүлэг', false, true], // үнэгүйд 3 хүртэл
  ['Давтлагын карт', false, true], // үнэгүйд 50 хүртэл
  ['Premium загварууд', false, true],
];

export default function BillingClient({ preselect }: { preselect: string | null }) {
  const supabase = createClient();
  const { user, profile, setProfile, toast } = useApp();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [buying, setBuying] = useState<string | null>(null);
  const [checkout, setCheckout] = useState<CheckoutData | null>(null);
  const premium = isPremium(profile);

  const load = useCallback(async () => {
    setError(null);
    const [p, o] = await Promise.all([
      supabase.from('plans').select('*').eq('active', true).order('sort'),
      supabase.from('orders').select('*, plans(name)').eq('user_id', user.id).order('created_at', { ascending: false }).limit(20),
    ]);
    if (p.error || o.error) setError(mnError(p.error ?? o.error));
    setPlans((p.data ?? []) as Plan[]);
    setOrders((o.data ?? []) as OrderRow[]);
    setLoading(false);
  }, [supabase, user.id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function buy(planId: string) {
    setBuying(planId);
    const res = await fetch('/api/payments/create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan_id: planId }) });
    const body = (await res.json().catch(() => ({}))) as CheckoutData & { error?: string };
    setBuying(null);
    if (!res.ok) return toast(body.error ?? 'Нэхэмжлэх үүсгэж чадсангүй', 'error');
    setCheckout(body);
    void load();
  }

  // ?plan=premium_month — үнийн хуудаснаас шууд ирсэн бол
  const autoStarted = useRef(false);
  useEffect(() => {
    if (preselect && !autoStarted.current && plans.some((p) => p.id === preselect) && !premium) {
      autoStarted.current = true;
      void buy(preselect);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselect, plans]);

  async function onPaid() {
    const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single();
    if (data) setProfile(data as Profile);
    void load();
  }

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Багц ба төлбөр" sub="QPay-ээр төлж Premium болно — төлөгдмөгц автоматаар идэвхжинэ" />

      <section className={`card mb-6 flex flex-wrap items-center gap-4 p-6 ${premium ? 'border-accent-line bg-hero' : ''}`}>
        <span className={`grid h-12 w-12 place-items-center rounded-2xl ${premium ? 'bg-accent text-on-accent' : 'bg-raised text-muted'}`}>
          <Crown size={22} aria-hidden="true" />
        </span>
        <div className="min-w-[200px] flex-1">
          <div className="eyebrow">Одоогийн багц</div>
          <div className="font-display text-xl font-bold text-head">{premium ? 'Premium' : 'Үнэгүй'}</div>
          <p className="text-sm text-muted">
            {premium
              ? profile.premium_until
                ? `${formatDateTime(profile.premium_until)} хүртэл хүчинтэй. Дахин худалдаж авбал хугацаа нь сунгагдана.`
                : 'Хугацаагүй (админ олгосон).'
              : 'Бүлэг 3 хүртэл, давтлагын карт 50 хүртэл. Premium-д бүгд хязгааргүй.'}
          </p>
        </div>
      </section>

      {loading ? (
        <Spinner />
      ) : error ? (
        <div className="card p-6 text-center" role="alert">
          <p className="mb-3 text-danger">{error}</p>
          <button type="button" className="btn btn-outline" onClick={() => void load()}>
            Дахин оролдох
          </button>
        </div>
      ) : (
        <>
          <div className="mb-8 grid gap-4 md:grid-cols-3">
            <div className="card flex flex-col p-6">
              <div className="eyebrow">Үнэгүй</div>
              <div className="mt-1 font-display text-3xl font-extrabold text-head">₮0</div>
              <p className="mb-4 text-sm text-muted">Үндсэн бүх боломж</p>
              <ul className="flex flex-col gap-2 text-sm">
                {FEATURES.map(([f, free]) => (
                  <li key={f} className={`flex items-start gap-2 ${free ? 'text-text' : 'text-muted'}`}>
                    <Check size={15} className={`mt-0.5 shrink-0 ${free ? 'text-accent' : 'opacity-30'}`} aria-hidden="true" />
                    {f}
                    {!free && f === 'Бүлэг' && ' (3 хүртэл)'}
                    {!free && f === 'Давтлагын карт' && ' (50 хүртэл)'}
                  </li>
                ))}
              </ul>
            </div>
            {plans.map((p, i) => (
              <div key={p.id} className={`card relative flex flex-col p-6 ${i === plans.length - 1 ? 'border-accent-line' : ''}`}>
                {i === plans.length - 1 && <span className="absolute -top-3 right-5 rounded-full bg-accent px-3 py-1 text-xs font-bold text-on-accent">Хамгийн ашигтай</span>}
                <div className="eyebrow">{p.name}</div>
                <div className="mt-1 font-display text-3xl font-extrabold text-head">{formatMnt(p.price)}</div>
                <p className="mb-4 text-sm text-muted">
                  {p.duration_days} хоног · {p.description}
                </p>
                <ul className="mb-6 flex flex-col gap-2 text-sm text-text">
                  {FEATURES.map(([f]) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check size={15} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" /> {f}
                      {(f === 'Бүлэг' || f === 'Давтлагын карт') && ' — хязгааргүй'}
                    </li>
                  ))}
                </ul>
                <button type="button" className="btn btn-primary mt-auto" disabled={!!buying} onClick={() => buy(p.id)}>
                  {buying === p.id ? 'Нэхэмжлэх үүсгэж байна…' : premium ? 'Хугацаа сунгах' : 'QPay-ээр төлөх'}
                </button>
              </div>
            ))}
          </div>

          <section className="card p-5">
            <h2 className="section-title mb-3">Захиалгын түүх</h2>
            {orders.length === 0 ? (
              <Empty title="Захиалга алга" text="Premium худалдаж авсны дараа таны төлбөрийн түүх энд харагдана." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted">
                      <th className="py-2 font-medium">Огноо</th>
                      <th className="py-2 font-medium">Багц</th>
                      <th className="py-2 text-right font-medium">Дүн</th>
                      <th className="py-2 text-right font-medium">Төлөв</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((o) => (
                      <tr key={o.id} className="border-t border-line2">
                        <td className="py-2.5 text-soft">{formatDateTime(o.created_at)}</td>
                        <td className="py-2.5 text-head">{o.plans?.name ?? o.plan_id}</td>
                        <td className="py-2.5 text-right text-head">{formatMnt(o.amount)}</td>
                        <td className="py-2.5 text-right">
                          <StatusBadge status={o.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {checkout && (
        <Checkout
          data={checkout}
          onClose={() => {
            setCheckout(null);
            void load();
          }}
          onPaid={onPaid}
        />
      )}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const s = ORDER_STATUS[status] ?? { label: status, tone: 'muted' as const };
  const cls = s.tone === 'ok' ? 'border-ok text-ok' : s.tone === 'warn' ? 'border-warn text-warn' : 'border-fieldline text-muted';
  return <span className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>{s.label}</span>;
}

/** Нэхэмжлэхийн цонх: QR + банкны апп + төлөв шууд шинэчлэгдэнэ (Realtime + 4 секунд тутам шалгана) */
function Checkout({ data, onClose, onPaid }: { data: CheckoutData; onClose: () => void; onPaid: () => Promise<void> }) {
  const supabase = createClient();
  const { toast } = useApp();
  const [status, setStatus] = useState<'pending' | 'paid' | 'cancelled'>('pending');
  const [qr, setQr] = useState<string | null>(data.payment.qr_image ? `data:image/png;base64,${data.payment.qr_image}` : null);
  const [checking, setChecking] = useState(false);
  const paidOnce = useRef(false);

  // QPay qr_image өгөөгүй (туршилтын горим) бол qr_text-ээс өөрсдөө зурна
  useEffect(() => {
    if (!qr && data.payment.qr_text) void QRCode.toDataURL(data.payment.qr_text, { margin: 1, width: 240 }).then(setQr);
  }, [qr, data.payment.qr_text]);

  const markPaid = useCallback(() => {
    if (paidOnce.current) return;
    paidOnce.current = true;
    setStatus('paid');
    toast('Төлбөр амжилттай! Premium идэвхжлээ 🎉');
    void onPaid();
  }, [onPaid, toast]);

  useEffect(() => {
    const ch = supabase
      .channel(`order-${data.order.id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders', filter: `id=eq.${data.order.id}` }, (payload) => {
        if ((payload.new as Order).status === 'paid') markPaid();
      })
      .subscribe();
    let tick = 0;
    const timer = setInterval(async () => {
      tick += 1;
      const { data: o } = await supabase.from('orders').select('status').eq('id', data.order.id).maybeSingle();
      if (o?.status === 'paid') return markPaid();
      if (o?.status === 'cancelled') return setStatus('cancelled');
      // Webhook алдагдсан тохиолдолд 12 секунд тутам төлбөрийн системээс өөрөөс нь шалгуулна (нөөц арга)
      if (tick % 3 === 0) {
        const res = await fetch('/api/payments/check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ order_id: data.order.id }) }).catch(() => null);
        const body = res?.ok ? ((await res.json().catch(() => ({}))) as { status?: string }) : {};
        if (body.status === 'paid') markPaid();
      }
    }, 4000);
    return () => {
      clearInterval(timer);
      void supabase.removeChannel(ch);
    };
  }, [supabase, data.order.id, markPaid]);

  async function check() {
    setChecking(true);
    const res = await fetch('/api/payments/check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ order_id: data.order.id }) });
    const body = (await res.json().catch(() => ({}))) as { status?: string; error?: string };
    setChecking(false);
    if (!res.ok) return toast(body.error ?? 'Шалгаж чадсангүй', 'error');
    if (body.status === 'paid') markPaid();
    else toast('Төлбөр хараахан орж ирээгүй байна', 'error');
  }

  return (
    <Modal open onClose={onClose} title={status === 'paid' ? 'Төлбөр амжилттай' : 'QPay-ээр төлөх'}>
      {status === 'paid' ? (
        <div className="relative overflow-hidden py-6 text-center" role="status">
          {Array.from({ length: 18 }, (_, i) => (
            <span key={i} aria-hidden="true" className="confetti-bit" style={{ background: ['var(--accent)', 'var(--c-amber)', 'var(--c-pink)', 'var(--c-blue)'][i % 4], ['--dx' as string]: `${(i - 9) * 18}px`, animationDelay: `${(i % 5) * 60}ms` }} />
          ))}
          <div className="anim-pop mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-accent text-on-accent">
            <Check size={32} aria-hidden="true" />
          </div>
          <div className="font-display text-xl font-bold text-head">Premium идэвхжлээ!</div>
          <p className="mt-1 text-sm text-muted">Захиалгын төлөв «Төлөгдсөн» боллоо. Бүх боломж хязгааргүй нээгдлээ.</p>
          <button type="button" className="btn btn-primary mt-5" onClick={onClose}>
            Үргэлжлүүлэх
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center text-center">
          <div className="text-sm text-muted">{data.order.plan_name}</div>
          <div className="mb-4 font-display text-3xl font-extrabold text-head">{formatMnt(data.order.amount)}</div>
          <div className="mb-3 grid h-[240px] w-[240px] place-items-center rounded-2xl bg-white p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {qr ? <img src={qr} alt="QPay QR код" width={224} height={224} /> : <Spinner label="QR үүсгэж байна…" />}
          </div>
          <p className="mb-4 text-sm text-soft">Банкны апп-аараа QR кодыг уншуулна уу.</p>

          {data.payment.bank_urls.length > 0 && (
            <div className="mb-4 w-full sm:hidden">
              <div className="eyebrow mb-2 flex items-center justify-center gap-1.5">
                <Smartphone size={13} aria-hidden="true" /> Утсан дээрээ апп-аар нээх
              </div>
              <div className="grid grid-cols-3 gap-2">
                {data.payment.bank_urls.slice(0, 9).map((b) => (
                  <a key={b.name} href={b.link} className="rounded-xl border border-line px-2 py-2 text-xs text-soft hover:border-accent-line">
                    {b.name}
                  </a>
                ))}
              </div>
            </div>
          )}

          {data.mock && data.payment.short_url && (
            <a href={data.payment.short_url} target="_blank" rel="noreferrer" className="btn btn-accent mb-3 w-full">
              <ExternalLink size={15} /> Туршилтын банкаар төлөх
            </a>
          )}

          <div className="flex w-full items-center gap-3 rounded-xl border border-line px-4 py-3 text-left">
            {status === 'cancelled' ? (
              <span className="text-sm text-muted">Энэ нэхэмжлэх цуцлагдсан. Цонхоо хааж дахин оролдоно уу.</span>
            ) : (
              <>
                <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-line border-t-accent" aria-hidden="true" />
                <span className="flex-1 text-sm text-soft">
                  Төлөв: <StatusBadge status="pending" />
                </span>
                <button type="button" className="btn btn-outline h-8 px-3 text-xs" onClick={check} disabled={checking}>
                  <RefreshCw size={13} className={checking ? 'animate-spin' : ''} /> Шалгах
                </button>
              </>
            )}
          </div>
          <p className="mt-3 text-xs text-muted">Төлбөр орж ирмэгц webhook-оор төлөв автоматаар «Төлөгдсөн» болно.</p>
          <p className="mt-1 text-[11px] text-muted">
            Төлбөрийн систем: {data.provider === 'botxon' ? 'QPay (жинхэнэ)' : data.provider === 'mock' ? 'Туршилтын банк' : 'QPay sandbox (туршилтын)'}
          </p>
        </div>
      )}
    </Modal>
  );
}
