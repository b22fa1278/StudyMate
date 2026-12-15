import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { verifyBotxonSignature } from '@/lib/botxon';
import { PAYMENT_SELECT, verifyAndSettle, type PaymentRow } from '@/lib/payments';

/**
 * Botxon webhook: төлбөр ормогц Botxon энэ хаяг руу нэг л удаа POST хийнэ.
 *   POST /api/payments/botxon/webhook   (X-Botxon-Signature: sha256=<hmac>)
 *
 * Хамгаалалт гурван давхар:
 *   1. Гарын үсгийг raw body дээр BOTXON_WEBHOOK_SECRET-ээр шалгана → хуурамч хүсэлт 401.
 *   2. invoiceId нь манай payments хүснэгтэд байх ёстой, orderRef нь тэр захиалга байх ёстой.
 *   3. verifyAndSettle() Botxon-оос төлбөрийн эцсийн төлвийг дахин асууж, дүнг захиалгатай тулгана.
 * Botxon 8 секундын дотор 2xx хүлээдэг, дахин илгээдэггүй тул алдаа гарсан ч 200 буцаана:
 * хэрэглэгчийн цонх 12 секунд тутам /api/payments/check-ээр нөөцөөр шалгадаг.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyBotxonSignature(raw, req.headers.get('x-botxon-signature'))) {
    return NextResponse.json({ error: 'bad signature' }, { status: 401 });
  }

  let evt: { event?: string; invoiceId?: string; orderRef?: string };
  try {
    evt = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: 'bad json' }, { status: 400 });
  }
  if (evt.event !== 'invoice.paid' || !evt.invoiceId) return NextResponse.json({ ignored: true });

  const admin = createServiceClient();
  const { data } = await admin.from('payments').select(PAYMENT_SELECT).eq('invoice_id', evt.invoiceId).maybeSingle();
  const payment = data as unknown as PaymentRow | null;
  if (!payment || (evt.orderRef && evt.orderRef !== payment.order_id)) return NextResponse.json({ ignored: true });

  try {
    return NextResponse.json({ status: await verifyAndSettle(payment) });
  } catch (e) {
    console.error('botxon webhook', e);
    return NextResponse.json({ status: 'pending' });
  }
}

export const dynamic = 'force-dynamic';
