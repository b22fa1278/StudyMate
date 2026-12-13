import { createServiceClient } from '@/lib/supabase/server';
import { checkPayment } from '@/lib/qpay';

export type PaymentRow = {
  id: string;
  order_id: string;
  invoice_id: string;
  status: 'pending' | 'paid' | 'failed';
  mock_paid_at: string | null;
  orders: { amount: number; status: string } | null;
};

/** Апп-ын нийтэд харагдах хаяг (webhook-ийн URL үүсгэхэд). Vercel дээр APP_URL-ээ заавал тохируулна. */
export function appUrl(req: Request): string {
  return (process.env.APP_URL || new URL(req.url).origin).replace(/\/$/, '');
}

/**
 * Төлбөрийг QPay-ээс баталгаажуулж, төлөгдсөн бол захиалга + багцыг шинэчилнэ.
 * Webhook болон «Төлбөр шалгах» товч хоёулаа энэ нэг функцийг дуудна.
 * Webhook-д ирсэн өгөгдөлд шууд итгэхгүй: заавал QPay-ээс өөрөөс нь асууна.
 */
export async function verifyAndSettle(payment: PaymentRow): Promise<'paid' | 'pending'> {
  if (payment.status === 'paid') return 'paid';
  const amount = payment.orders?.amount ?? 0;
  const check = await checkPayment(payment.invoice_id, payment.mock_paid_at, amount);
  if (!check.paid || check.paidAmount < amount) return 'pending';

  const admin = createServiceClient();
  const { error } = await admin.rpc('mark_payment_paid', {
    p_payment: payment.id,
    p_provider_payment_id: check.paymentId,
    p_amount: check.paidAmount,
    p_raw: check.raw,
  });
  if (error) throw new Error(error.message);
  return 'paid';
}

export const PAYMENT_SELECT = 'id, order_id, invoice_id, status, mock_paid_at, orders(amount, status)';
