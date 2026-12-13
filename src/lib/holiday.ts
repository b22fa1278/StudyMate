import { useCallback, useEffect, useState } from 'react';

/**
 * Баярын загвар. Баяр бүр тодорхой хугацаанд л цэсэнд санал болгогдоно,
 * хэрэглэгч өөрөө асааж/унтраана (localStorage-д хадгална).
 * Шинэ баяр нэмэх бол HOLIDAYS-д мөр нэмээд globals.css-д өнгийг нь бичнэ.
 */
export type Holiday = { id: 'newyear'; name: string; title: string; from: [number, number]; to: [number, number]; target: [number, number] };

export const HOLIDAYS: Holiday[] = [
  // [сар (1-12), өдөр]; to < from бол оны заагийг давна
  { id: 'newyear', name: 'Шинэ жил', title: 'Шинэ жил ирж байна', from: [12, 1], to: [1, 10], target: [1, 1] },
];

const KEY = 'sm-holiday';
const md = (d: Date) => (d.getMonth() + 1) * 100 + d.getDate();

/** Өнөөдөр санал болгох баяр (байхгүй бол null) ба хүртэл үлдсэн хоног */
export function currentHoliday(now = new Date()): (Holiday & { daysLeft: number }) | null {
  const t = md(now);
  for (const h of HOLIDAYS) {
    const a = h.from[0] * 100 + h.from[1];
    const b = h.to[0] * 100 + h.to[1];
    const inside = a <= b ? t >= a && t <= b : t >= a || t <= b;
    if (!inside) continue;
    let target = new Date(now.getFullYear(), h.target[0] - 1, h.target[1]);
    if (target.getTime() < new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) target = new Date(now.getFullYear() + 1, h.target[0] - 1, h.target[1]);
    const daysLeft = Math.round((target.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86_400_000);
    return { ...h, daysLeft: daysLeft > 300 ? 0 : daysLeft };
  }
  return null;
}

function apply(id: string | null) {
  if (typeof document === 'undefined') return;
  if (id) document.documentElement.dataset.holiday = id;
  else delete document.documentElement.dataset.holiday;
}

/** Баярын загварыг асаах/унтраах. SSR-д false, хөтөч дээр localStorage-оос уншина. */
export function useHoliday() {
  const [info, setInfo] = useState<ReturnType<typeof currentHoliday>>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const h = currentHoliday();
    setInfo(h);
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(KEY);
    } catch {}
    const active = !!h && saved === h.id;
    setOn(active);
    apply(active ? h!.id : null);
  }, []);

  const toggle = useCallback(() => {
    if (!info) return;
    setOn((v) => {
      const next = !v;
      try {
        if (next) localStorage.setItem(KEY, info.id);
        else localStorage.removeItem(KEY);
      } catch {}
      apply(next ? info.id : null);
      return next;
    });
  }, [info]);

  return { info, on, toggle };
}
