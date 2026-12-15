import crypto from 'crypto';

/**
 * Botxon payment gateway — жинхэнэ QPay нэхэмжлэх үүсгэж, мөнгийг ШУУД өөрийн банкны данс руу оруулна.
 * ЗӨВХӨН сервер талд ашиглана: API key, webhook secret хөтөч рүү хэзээ ч гарахгүй.
 *
 * Урсгал:
 *   1. POST /api/gateway/v1/invoices       → id, qrText, qrImage, shortUrl, urls (банкны апп)
 *   2. Төлбөр ормогц Botxon манай webhook руу POST хийнэ (X-Botxon-Signature: sha256=<hmac>)
 *   3. GET  /api/gateway/v1/invoices/{id}  → төлбөрийн эцсийн үнэн (webhook-д шууд итгэхгүй)
 */

const BASE = () => (process.env.BOTXON_GATEWAY_URL || 'https://botxon.chat').replace(/\/$/, '');

function key(): string {
  const k = process.env.BOTXON_GATEWAY_KEY;
  if (!k) throw new Error('BOTXON_GATEWAY_KEY тохируулаагүй байна');
  return k;
}

export type BotxonInvoice = {
  id: string;
  qrText: string | null;
  qrImage: string | null; // "data:image/png;base64,..." эсвэл null
  shortUrl: string | null;
  urls?: { name: string; logo?: string; link: string }[];
  amount: number;
  orderRef?: string;
};

export type BotxonStatus = {
  id: string;
  status: 'paid' | 'pending' | 'failed';
  amount: number;
  orderRef?: string;
  paidAt?: string | null;
  paymentId?: string | null;
};

async function request<T>(path: string, init: RequestInit): Promise<T> {
  const res = await fetch(`${BASE()}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${key()}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    cache: 'no-store',
  });
  const text = await res.text();
  if (!res.ok) {
    const reason: Record<number, string> = {
      401: 'API key буруу байна',
      400: 'Дүн буруу байна',
      404: 'Нэхэмжлэх олдсонгүй',
      429: 'Хэт олон хүсэлт, түр хүлээгээд дахин оролдоно уу',
      502: 'QPay дээр нэхэмжлэх үүсгэж чадсангүй, дахин оролдоно уу',
    };
    throw new Error(`Botxon: ${reason[res.status] ?? 'алдаа'} (${res.status})`);
  }
  return JSON.parse(text) as T;
}

export function createBotxonInvoice(p: { amount: number; description: string; orderRef: string; customerName?: string }) {
  return request<BotxonInvoice>('/api/gateway/v1/invoices', {
    method: 'POST',
    body: JSON.stringify({
      amount: Math.round(p.amount),
      description: p.description,
      orderRef: p.orderRef,
      ...(p.customerName ? { customerName: p.customerName.slice(0, 100) } : {}),
    }),
  });
}

export function getBotxonInvoice(id: string) {
  return request<BotxonStatus>(`/api/gateway/v1/invoices/${encodeURIComponent(id)}`, { method: 'GET' });
}

/** Webhook-ийн гарын үсгийг raw body дээр (JSON.parse-аас ӨМНӨ) тогтмол хугацаатай харьцуулж шалгана. */
export function verifyBotxonSignature(raw: string, header: string | null): boolean {
  const secret = process.env.BOTXON_WEBHOOK_SECRET;
  if (!secret || !header) return false;
  const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(raw).digest('hex');
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
