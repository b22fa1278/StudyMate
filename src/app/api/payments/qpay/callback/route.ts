import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { PAYMENT_SELECT, verifyAndSettle, type PaymentRow } from '@/lib/payments';

/**
 * QPay webhook. Төлбөр орж ирэхэд QPay энэ хаяг руу хандана:
 *   /api/payments/qpay/callback?token=<payments.callback_token>
 * token нь зөвхөн манай сервер ба QPay мэдэх санамсаргүй утга — хэн нэгэн хаягийг таавал ч
 * verifyAndSettle() нь QPay-ээс өөрөөс нь шалгадаг тул хуурамч «төлөгдсөн» дуудлага ажиллахгүй.
 */
async function handle(req: Request) {
  const token = new URL(req.url).searchParams.get('token');
  if (!token || token.length < 20) return NextResponse.json({ error: 'token алга' }, { status: 400 });

  const admin = createServiceClient();
  const { data } = await admin.from('payments').select(PAYMENT_SELECT).eq('callback_token', token).maybeSingle();
  if (!data) return NextResponse.json({ error: 'Төлбөр олдсонгүй' }, { status: 404 });

  try {
    const status = await verifyAndSettle(data as unknown as PaymentRow);
    // QPay хариуд 200 хүлээдэг. Төлбөр хараахан ороогүй бол дараа нь дахин дуудна.
    return NextResponse.json({ status });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Алдаа' }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
export const dynamic = 'force-dynamic';
