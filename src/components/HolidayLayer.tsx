'use client';

import Mate from './Mate';

const BULB_COLORS = ['#f5c451', '#ef4444', '#34d399', '#60a5fa'];

/** Шинэ жилийн чимэглэл: цас, гэрлэн чимэглэл, малгайтай Мэйт. Дарахад саад болохгүй (pointer-events: none). */
export default function HolidayLayer() {
  return (
    <>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[35] overflow-hidden">
        {Array.from({ length: 36 }, (_, i) => (
          <span
            key={i}
            className="snowflake"
            style={{ left: `${(i * 37) % 100}%`, width: 3 + (i % 4), height: 3 + (i % 4), opacity: 0.35 + (i % 5) * 0.12, animationDuration: `${9 + (i % 7) * 2}s`, animationDelay: `${-((i * 1.3) % 14)}s` }}
          />
        ))}
      </div>
      <div aria-hidden="true" className="pointer-events-none fixed left-0 right-0 top-0 z-[36] flex h-[30px] justify-around bg-gradient-to-b from-black/25 to-transparent lg:left-[232px]">
        {Array.from({ length: 22 }, (_, i) => (
          <span
            key={i}
            className="bulb"
            style={{ marginTop: 6 + Math.round(Math.sin(i * 0.9) * 5), background: BULB_COLORS[i % 4], boxShadow: `0 0 12px ${BULB_COLORS[i % 4]}`, animationDelay: `${(i % 4) * 0.45}s` }}
          />
        ))}
      </div>
      <div aria-hidden="true" className="pointer-events-none fixed bottom-4 left-[250px] z-[36] hidden items-end gap-2 xl:flex">
        <Mate pose="happy" hat size={96} />
        <span className="mb-16 rounded-xl rounded-bl-[4px] border border-accent-line bg-surface px-3 py-2 text-[13px] font-semibold text-head shadow-[var(--shadow)]">Шинэ оны мэнд!</span>
      </div>
    </>
  );
}
