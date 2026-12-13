import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { createServiceClient } from '@/lib/supabase/server';
import { QPAY_MOCK } from '@/lib/qpay';
import MockBank from './MockBank';

export const metadata: Metadata = { title: 'Туршилтын банк' };
export const dynamic = 'force-dynamic';

/** QPAY_MOCK=true үед QR кодыг утсаараа уншуулахад нээгдэх «банкны апп»-ын дуураймал. */
export default async function MockBankPage({ params }: { params: { id: string } }) {
  if (!QPAY_MOCK) notFound();
  const admin = createServiceClient();
  const { data } = await admin.from('payments').select('id, status, orders(amount, plans(name))').eq('id', params.id).maybeSingle();
  if (!data) notFound();
  const order = data.orders as unknown as { amount: number; plans: { name: string } | null } | null;
  return <MockBank paymentId={data.id} amount={order?.amount ?? 0} planName={order?.plans?.name ?? 'StudyMate'} alreadyPaid={data.status === 'paid'} />;
}
