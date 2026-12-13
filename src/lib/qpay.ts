/**
 * QPay v2 merchant API — ЗӨВХӨН сервер талд (Route Handler) ашиглана.
 * Нууц үг, токен хөтөч рүү хэзээ ч гарахгүй.
 *
 * Урсгал:
 *   1. POST /v2/auth/token      (Basic auth: username:password) → access_token
 *   2. POST /v2/invoice         → invoice_id, qr_text, qr_image, urls (банкны апп)
 *   3. QPay төлбөр орж ирмэгц callback_url руу хандана (webhook)
 *   4. POST /v2/payment/check   → webhook-д шууд итгэхгүй, QPay-ээс дахин баталгаажуулна
 *
 * QPAY_MOCK=true үед QPay руу хандахгүй, туршилтын банкны хуудсаар (/pay/mock/...) төлнө.
 */

export const QPAY_MOCK = process.env.QPAY_MOCK === 'true';

const BASE = (process.env.QPAY_BASE_URL || 'https://merchant-sandbox.qpay.mn').replace(/\/$/, '');

export type Invoice = {
  invoice_id: string;
  qr_text: string | null;
  qr_image: string | null; // base64 PNG
  short_url: string | null;
  bank_urls: { name: string; logo?: string; link: string }[];
};

export type PaymentCheck = { paid: boolean; paidAmount: number; paymentId: string | null; raw: unknown };

let cached: { token: string; expires: number } | null = null;

async function token(): Promise<string> {
  if (cached && cached.expires > Date.now() + 60_000) return cached.token;
  const user = process.env.QPAY_USERNAME;
  const pass = process.env.QPAY_PASSWORD;
  if (!user || !pass) throw new Error('QPAY_USERNAME, QPAY_PASSWORD тохируулаагүй байна');

  const res = await fetch(`${BASE}/v2/auth/token`, {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(`${user}:${pass}`).toString('base64') },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`QPay нэвтрэлт амжилтгүй (${res.status})`);
  const body = (await res.json()) as { access_token: string; expires_in?: number };
  // expires_in нь зарим орчинд unix секунд, заримд нь үргэлжлэх хугацаа байдаг тул 50 минутаар хязгаарлана
  cached = { token: body.access_token, expires: Date.now() + 50 * 60_000 };
  return cached.token;
}

async function call<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`QPay ${path} алдаа (${res.status}): ${text.slice(0, 200)}`);
  return JSON.parse(text) as T;
}

/** Нэхэмжлэх үүсгэнэ. senderInvoiceNo нь манай захиалгын дугаар. */
export async function createInvoice(p: {
  senderInvoiceNo: string;
  amount: number;
  description: string;
  callbackUrl: string;
  mockPayUrl: string;
}): Promise<Invoice> {
  if (QPAY_MOCK) {
    return {
      invoice_id: `MOCK-${p.senderInvoiceNo}`,
      qr_text: p.mockPayUrl, // утсаараа уншуулахад туршилтын банкны хуудас нээгдэнэ
      qr_image: null,
      short_url: p.mockPayUrl,
      bank_urls: [],
    };
  }
  const inv = await call<{
    invoice_id: string;
    qr_text: string;
    qr_image: string;
    qPay_shortUrl?: string;
    urls?: { name: string; logo?: string; link: string }[];
  }>('/v2/invoice', {
    invoice_code: process.env.QPAY_INVOICE_CODE || 'TEST_INVOICE',
    sender_invoice_no: p.senderInvoiceNo,
    invoice_receiver_code: 'terminal',
    invoice_description: p.description,
    amount: p.amount,
    callback_url: p.callbackUrl,
  });
  return {
    invoice_id: inv.invoice_id,
    qr_text: inv.qr_text,
    qr_image: inv.qr_image,
    short_url: inv.qPay_shortUrl ?? null,
    bank_urls: inv.urls ?? [],
  };
}

/** Нэхэмжлэх төлөгдсөн эсэхийг QPay-ээс асууна. mockPaidAt — зөвхөн туршилтын горимд. */
export async function checkPayment(invoiceId: string, mockPaidAt: string | null, amount: number): Promise<PaymentCheck> {
  if (QPAY_MOCK) {
    return { paid: !!mockPaidAt, paidAmount: mockPaidAt ? amount : 0, paymentId: mockPaidAt ? `MOCKPAY-${invoiceId}` : null, raw: { mock: true, mockPaidAt } };
  }
  const r = await call<{ count: number; paid_amount?: number; rows?: { payment_id: string; payment_status: string; payment_amount: string | number }[] }>(
    '/v2/payment/check',
    { object_type: 'INVOICE', object_id: invoiceId, offset: { page_number: 1, page_limit: 100 } },
  );
  const paidRows = (r.rows ?? []).filter((x) => x.payment_status === 'PAID');
  const paidAmount = Number(r.paid_amount ?? paidRows.reduce((s, x) => s + Number(x.payment_amount), 0));
  return { paid: paidRows.length > 0, paidAmount, paymentId: paidRows[0]?.payment_id ?? null, raw: r };
}
