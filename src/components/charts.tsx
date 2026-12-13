'use client';

import { useState } from 'react';

type Point = { label: string; value: number };

/**
 * Энгийн SVG баганан график (гадны сангүй). Хулганаар заахад утга харагдана.
 * Өнгө нь CSS хувьсагчаас тул бараан/цайвар горимд автоматаар тохирно.
 */
export function BarChart({ data, format = String, height = 160, color = 'var(--accent)', label }: { data: Point[]; format?: (n: number) => string; height?: number; color?: string; label: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const w = 100 / Math.max(1, data.length);
  const total = data.reduce((s, d) => s + d.value, 0);
  const shown = hover !== null ? data[hover] : null;

  return (
    <figure className="m-0">
      <div className="mb-2 flex items-baseline gap-2 text-sm">
        <span className="font-display text-xl font-bold text-head">{shown ? format(shown.value) : format(total)}</span>
        <span className="text-xs text-muted">{shown ? shown.label : 'нийт'}</span>
      </div>
      <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="block w-full" style={{ height }} role="img" aria-label={`${label}: нийт ${format(total)}`} onMouseLeave={() => setHover(null)}>
        {[0.25, 0.5, 0.75].map((g) => (
          <line key={g} x1="0" x2="100" y1={height * g} y2={height * g} stroke="var(--line)" strokeWidth="0.3" vectorEffect="non-scaling-stroke" />
        ))}
        {data.map((d, i) => {
          const h = (d.value / max) * (height - 4);
          return (
            <g key={i} onMouseEnter={() => setHover(i)}>
              <rect x={i * w} y={0} width={w} height={height} fill="transparent" />
              <rect x={i * w + w * 0.18} y={height - h} width={w * 0.64} height={Math.max(h, d.value ? 1.5 : 0)} rx={0.6} fill={color} opacity={hover === null || hover === i ? 1 : 0.45} />
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-1.5 flex justify-between text-[10px] text-muted">
        <span>{data[0]?.label}</span>
        <span>{data[Math.floor(data.length / 2)]?.label}</span>
        <span>{data[data.length - 1]?.label}</span>
      </figcaption>
    </figure>
  );
}

/** Хэвтээ хувь хуваарилалт (жишээ нь захиалгын төлөв) */
export function SplitBar({ parts }: { parts: { label: string; value: number; color: string }[] }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full bg-raised" role="img" aria-label={parts.map((p) => `${p.label} ${p.value}`).join(', ')}>
        {total > 0 && parts.map((p) => <span key={p.label} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} />)}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs">
        {parts.map((p) => (
          <span key={p.label} className="flex items-center gap-1.5 text-soft">
            <i className="h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} aria-hidden="true" />
            {p.label} <b className="text-head">{p.value}</b>
            <span className="text-muted">{total ? `(${Math.round((p.value / total) * 100)}%)` : ''}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
