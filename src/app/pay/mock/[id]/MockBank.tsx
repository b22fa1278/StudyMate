'use client';

import { useState } from 'react';
import { CheckCircle2, Landmark } from 'lucide-react';
import { formatMnt } from '@/lib/format';

export default function MockBank({ paymentId, amount, planName, alreadyPaid }: { paymentId: string; amount: number; planName: string; alreadyPaid: boolean }) {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>(alreadyPaid ? 'done' : 'idle');
  const [err, setErr] = useState('');

  async function pay() {
    setState('busy');
    const res = await fetch('/api/payments/mock/pay', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ payment_id: paymentId }) });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setErr(body.error ?? 'Төлбөр амжилтгүй');
      setState('error');
    } else setState('done');
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg px-4">
      <div className="card w-full max-w-sm p-6 text-center">
        <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-accent-soft text-accent">
          <Landmark size={22} aria-hidden="true" />
        </div>
        <div className="eyebrow">Туршилтын банк · QPay sandbox</div>
        <h1 className="mt-1 font-display text-xl font-bold text-head">{planName}</h1>
        <div className="my-4 font-display text-3xl font-extrabold text-head">{formatMnt(amount)}</div>
        <p className="mb-5 text-xs text-muted">Энэ бол жинхэнэ мөнгө шилжүүлэхгүй туршилтын хуудас. «Төлөх» дарахад QPay-ийн адилаар StudyMate-ийн webhook руу мэдэгдэл очно.</p>
        {state === 'done' ? (
          <p className="flex items-center justify-center gap-2 font-semibold text-ok" role="status">
            <CheckCircle2 size={18} aria-hidden="true" /> Төлбөр амжилттай. Апп руугаа буцна уу.
          </p>
        ) : (
          <button type="button" className="btn btn-primary w-full" onClick={pay} disabled={state === 'busy'}>
            {state === 'busy' ? 'Төлж байна…' : 'Төлөх'}
          </button>
        )}
        {state === 'error' && <p className="mt-3 text-sm text-danger" role="alert">{err}</p>}
      </div>
    </main>
  );
}
