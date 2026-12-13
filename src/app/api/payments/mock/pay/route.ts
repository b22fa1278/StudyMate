import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { QPAY_MOCK } from '@/lib/qpay';
import { appUrl } from '@/lib/payments';
import { POST as qpayCallback } from '../../qpay/callback/route';

/**
 * ЗӨВХӨН туршилтын горим (QPAY_MOCK=true). Банкны апп-аар төлсөнтэй адил:
 *   1) төлбөрийг «банкинд төлөгдсөн» гэж тэмдэглэнэ
 *   2) QPay-ийн адилаар манай webhook-ийг (callback route) дуудна
 * Захиалгын төлөвийг энэ route ӨӨРӨӨ өөрчлөхгүй — webhook өөрчилнө.
 * Webhook-ийг сүлжээгээр биш шууд функцээр дууддаг тул Vercel-ийн preview хамгаалалтад саатахгүй.
 */
export async function POST(req: Request) {
  if (!QPAY_MOCK) return NextResponse.json({ error: 'Туршилтын горим идэвхгүй' }, { status: 404 });
  const { payment_id } = (await req.json().catch(() => ({}))) as { payment_id?: string };

  const admin = createServiceClient();
  const { data: pay } = await admin.from('payments').update({ mock_paid_at: new Date().toISOString() }).eq('id', payment_id ?? '').eq('status', 'pending').select('callback_token').maybeSingle();
  if (!pay) return NextResponse.json({ error: 'Төлбөр олдсонгүй эсвэл аль хэдийн төлөгдсөн' }, { status: 404 });

  const res = await qpayCallback(new Request(`${appUrl(req)}/api/payments/qpay/callback?token=${pay.callback_token}`, { method: 'POST' }));
  const body = await res.json().catch(() => ({}));
  return NextResponse.json(body, { status: res.status });
}
