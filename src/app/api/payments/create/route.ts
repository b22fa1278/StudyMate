import { NextResponse } from 'next/server';
import { createClient, createServiceClient } from '@/lib/supabase/server';
import { createInvoice, PAYMENT_PROVIDER, QPAY_MOCK } from '@/lib/qpay';
import { appUrl } from '@/lib/payments';

/**
 * Захиалга + QPay нэхэмжлэх үүсгэнэ.
 * Үнийг клиентээс БИШ, өгөгдлийн сангийн plans хүснэгтээс авна (хэрэглэгч үнээ өөрчилж чадахгүй).
 */
export async function POST(req: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Нэвтэрнэ үү' }, { status: 401 });

  const { plan_id } = (await req.json().catch(() => ({}))) as { plan_id?: string };
  if (!plan_id || typeof plan_id !== 'string') return NextResponse.json({ error: 'Багц сонгоно уу' }, { status: 400 });

  const admin = createServiceClient();
  const { data: plan } = await admin.from('plans').select('*').eq('id', plan_id).eq('active', true).maybeSingle();
  if (!plan) return NextResponse.json({ error: 'Ийм багц олдсонгүй' }, { status: 404 });

  // Өмнөх төлөгдөөгүй захиалгуудыг цуцална (нэг хэрэглэгчид нэг л идэвхтэй нэхэмжлэх)
  await admin.from('orders').update({ status: 'cancelled' }).eq('user_id', user.id).eq('status', 'pending');

  const { data: order, error: oErr } = await admin
    .from('orders')
    .insert({ user_id: user.id, plan_id: plan.id, amount: plan.price })
    .select('id, amount, created_at')
    .single();
  if (oErr || !order) return NextResponse.json({ error: oErr?.message ?? 'Захиалга үүсгэж чадсангүй' }, { status: 500 });

  // Эхлээд төлбөрийн мөр үүсгэж callback_token-оо авна
  const { data: pay, error: pErr } = await admin.from('payments').insert({ order_id: order.id, invoice_id: 'pending' }).select('id, callback_token').single();
  if (pErr || !pay) return NextResponse.json({ error: pErr?.message ?? 'Төлбөр үүсгэж чадсангүй' }, { status: 500 });

  const base = appUrl(req);
  const { data: profile } = await admin.from('profiles').select('full_name').eq('id', user.id).maybeSingle();
  try {
    const inv = await createInvoice({
      senderInvoiceNo: order.id.slice(0, 8).toUpperCase(),
      amount: order.amount,
      description: `StudyMate ${plan.name}`,
      callbackUrl: `${base}/api/payments/qpay/callback?token=${pay.callback_token}`,
      mockPayUrl: `${base}/pay/mock/${pay.id}`,
      orderRef: order.id,
      customerName: profile?.full_name ?? undefined,
    });
    const { error } = await admin
      .from('payments')
      .update({ invoice_id: inv.invoice_id, qr_text: inv.qr_text, qr_image: inv.qr_image, short_url: inv.short_url, bank_urls: inv.bank_urls })
      .eq('id', pay.id);
    if (error) throw new Error(error.message);
    // Vercel Logs-д аль төлбөрийн систем ашиглагдсаныг харуулна (нууц утга бичихгүй)
    console.log(`[payments/create] provider=${PAYMENT_PROVIDER} invoice=${inv.invoice_id} qr_image=${inv.qr_image ? 'yes' : 'no'} qr_text=${inv.qr_text ? inv.qr_text.slice(0, 12) + '…' : 'no'}`);

    return NextResponse.json({
      order: { id: order.id, amount: order.amount, plan_name: plan.name },
      payment: { id: pay.id, qr_text: inv.qr_text, qr_image: inv.qr_image, short_url: inv.short_url, bank_urls: inv.bank_urls },
      mock: QPAY_MOCK,
      provider: PAYMENT_PROVIDER,
    });
  } catch (e) {
    await admin.from('payments').update({ status: 'failed' }).eq('id', pay.id);
    await admin.from('orders').update({ status: 'cancelled' }).eq('id', order.id);
    const msg = e instanceof Error ? e.message : 'QPay-тэй холбогдож чадсангүй';
    console.error(`[payments/create] provider=${PAYMENT_PROVIDER} error=${msg}`);
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
