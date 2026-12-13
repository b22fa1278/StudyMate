import { NextResponse } from 'next/server';
import { createClient, createServiceClient } from '@/lib/supabase/server';
import { PAYMENT_SELECT, verifyAndSettle, type PaymentRow } from '@/lib/payments';

/**
 * «Төлбөр шалгах» товч. Webhook ирээгүй үед (жишээ нь localhost дээр QPay хандаж чадахгүй)
 * хэрэглэгч өөрөө QPay-ээс шалгуулна. Логик нь webhook-тэй яг адил.
 */
export async function POST(req: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Нэвтэрнэ үү' }, { status: 401 });

  const { order_id } = (await req.json().catch(() => ({}))) as { order_id?: string };
  // Хэрэглэгчийн эрхээр (RLS) уншина — зөвхөн өөрийн захиалгаа шалгана
  const { data: order } = await supabase.from('orders').select('id, status').eq('id', order_id ?? '').maybeSingle();
  if (!order) return NextResponse.json({ error: 'Захиалга олдсонгүй' }, { status: 404 });
  if (order.status !== 'pending') return NextResponse.json({ status: order.status });

  const admin = createServiceClient();
  const { data: pay } = await admin.from('payments').select(PAYMENT_SELECT).eq('order_id', order.id).neq('status', 'failed').order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (!pay) return NextResponse.json({ status: 'pending' });

  try {
    return NextResponse.json({ status: await verifyAndSettle(pay as unknown as PaymentRow) });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'QPay-ээс шалгаж чадсангүй' }, { status: 502 });
  }
}
