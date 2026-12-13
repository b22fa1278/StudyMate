import type { Block } from './types';

/** Leitner хайрцаг бүрийн давтах завсар (өдөр) — SQL-ийн review_card()-тай ижил */
export const BOX_DAYS = [1, 2, 4, 8, 16];
export const BOX_LABELS = ['Шинэ', 'Сурч буй', 'Дунд', 'Сайн', 'Цээжилсэн'];
export const FREE_CARD_LIMIT = 50;

/**
 * Тэмдэглэлээс карт гаргах: «Нэр томьёо :: тайлбар» хэлбэртэй мөр бүр нэг карт.
 * Жишээ: "Инфляци :: Үнийн ерөнхий түвшин тасралтгүй өсөх үзэгдэл"
 */
export function extractCards(blocks: Block[]): { front: string; back: string }[] {
  const seen = new Set<string>();
  const out: { front: string; back: string }[] = [];
  for (const b of blocks) {
    const i = b.text.indexOf('::');
    if (i < 0) continue;
    const front = b.text.slice(0, i).trim().slice(0, 500);
    const back = b.text.slice(i + 2).trim().slice(0, 2000);
    if (!front || !back || seen.has(front)) continue;
    seen.add(front);
    out.push({ front, back });
  }
  return out;
}
