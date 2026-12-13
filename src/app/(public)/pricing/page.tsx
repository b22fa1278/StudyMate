import type { Metadata } from 'next';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { formatMnt } from '@/lib/format';
import type { Plan } from '@/lib/types';

export const metadata: Metadata = { title: 'Үнэ' };
export const dynamic = 'force-dynamic';

const FREE = ['Хуваарь, ажил, хуанли, сануулга', 'Тэмдэглэл ба үнэгүй загварууд', 'Pomodoro, ахицын тайлан', 'Ачааллын зураг', '3 хүртэл бүлэг', '50 хүртэл давтлагын карт'];
const PREMIUM = ['Үнэгүйн бүх боломж', 'Хязгааргүй бүлэг', 'Хязгааргүй давтлагын карт', 'Бүх Premium загвар', 'QPay-ээр нэг удаа төлнө — автомат сунгалтгүй'];

export default async function PricingPage() {
  const supabase = createClient();
  const [{ data }, { data: auth }] = await Promise.all([supabase.from('plans').select('*').eq('active', true).order('sort'), supabase.auth.getUser()]);
  const plans = (data ?? []) as Plan[];
  const monthly = plans.find((p) => p.duration_days <= 31);
  const href = (id: string) => (auth.user ? `/billing?plan=${id}` : `/login?mode=signup&next=${encodeURIComponent(`/billing?plan=${id}`)}`);

  return (
    <div className="mx-auto max-w-6xl px-5 py-14 sm:px-10">
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="font-display text-4xl font-extrabold text-head">Энгийн, ил тод үнэ</h1>
        <p className="mt-3 text-soft">Үндсэн боломж бүгд үнэгүй. Илүү ихийг хүсвэл Premium-ийг QPay-ээр (банкны апп-аар QR уншуулж) төлнө.</p>
      </div>

      <div className="mt-10 grid gap-5 md:grid-cols-3">
        <div className="card flex flex-col p-7">
          <div className="eyebrow">Үнэгүй</div>
          <div className="mt-2 font-display text-4xl font-extrabold text-head">₮0</div>
          <p className="mb-5 text-sm text-muted">Үргэлж</p>
          <ul className="mb-7 flex flex-col gap-2.5 text-sm text-text">
            {FREE.map((f) => (
              <li key={f} className="flex gap-2">
                <Check size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" /> {f}
              </li>
            ))}
          </ul>
          <Link href={auth.user ? '/today' : '/login?mode=signup'} className="btn btn-outline mt-auto">
            {auth.user ? 'Апп нээх' : 'Үнэгүй эхлэх'}
          </Link>
        </div>
        {plans.map((p, i) => {
          const best = i === plans.length - 1 && plans.length > 1;
          const perMonth = Math.round(p.price / (p.duration_days / 30));
          const saving = monthly && p.id !== monthly.id ? Math.round((1 - perMonth / monthly.price) * 100) : 0;
          return (
            <div key={p.id} className={`card relative flex flex-col p-7 ${best ? 'border-accent ring-1 ring-[var(--accent-line)]' : ''}`}>
              {best && <span className="absolute -top-3 left-7 rounded-full bg-accent px-3 py-1 text-xs font-bold text-on-accent">Хамгийн ашигтай</span>}
              <div className="eyebrow">{p.name}</div>
              <div className="mt-2 font-display text-4xl font-extrabold text-head">{formatMnt(p.price)}</div>
              <p className="mb-5 text-sm text-muted">
                {p.duration_days} хоног{saving > 0 && ` · сард ${formatMnt(perMonth)} (${saving}% хэмнэлт)`}
              </p>
              <ul className="mb-7 flex flex-col gap-2.5 text-sm text-text">
                {PREMIUM.map((f) => (
                  <li key={f} className="flex gap-2">
                    <Check size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" /> {f}
                  </li>
                ))}
              </ul>
              <Link href={href(p.id)} className={`btn mt-auto ${best ? 'btn-primary' : 'btn-accent'}`}>
                Сонгох
              </Link>
            </div>
          );
        })}
      </div>
      {plans.length === 0 && <p className="mt-6 text-center text-muted">Одоогоор идэвхтэй багц алга.</p>}
    </div>
  );
}
