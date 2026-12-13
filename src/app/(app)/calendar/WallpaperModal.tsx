'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, ImagePlus } from 'lucide-react';
import { formatDay, MONTHS, WEEKDAYS } from '@/lib/date';
import type { WeekDay } from '@/lib/week';
import { Modal } from '@/components/ui';
import { validateImage } from '@/components/ImageUpload';

type Preset = { id: string; label: string; w: number; h: number; kind: 'phone' | 'desk' };
const PRESETS: Preset[] = [
  { id: 'iphone', label: 'iPhone', w: 1179, h: 2556, kind: 'phone' },
  { id: 'android', label: 'Android', w: 1080, h: 2400, kind: 'phone' },
  { id: 'fhd', label: 'Компьютер (1920×1080)', w: 1920, h: 1080, kind: 'desk' },
  { id: 'qhd', label: 'Компьютер (2560×1440)', w: 2560, h: 1440, kind: 'desk' },
];

/** CSS хувьсагчийн одоогийн утга (горим, өнгө, баярын загварыг дагана) */
const cssVar = (name: string, fallback: string) => (typeof window === 'undefined' ? fallback : getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback);

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Текст өргөнд багтахгүй бол «…»-ээр таслана */
function fit(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + '…').width > max) t = t.slice(0, -1);
  return t + '…';
}

/**
 * Энэ 7 хоногийн хуваарь, ажлыг утас / компьютерын дэлгэцийн зураг (PNG) болгоно.
 * Бүх зураг хөтөч дээр Canvas-аар зурагдана — сервер рүү юу ч илгээхгүй.
 * Утасны дээд 30%-ийг системийн цагт зориулж хоосон үлдээнэ.
 */
export default function WallpaperModal({ open, onClose, days }: { open: boolean; onClose: () => void; days: WeekDay[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [preset, setPreset] = useState<Preset>(PRESETS[0]);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !canvas.current) return;
    const cv = canvas.current;
    cv.width = preset.w;
    cv.height = preset.h;
    const ctx = cv.getContext('2d')!;
    const font = getComputedStyle(document.body).fontFamily || 'sans-serif';
    const C = {
      bg: cssVar('--bg', '#0e1014'),
      panel: cssVar('--surface', '#13161c'),
      line: cssVar('--line', '#222731'),
      text: cssVar('--text', '#e6e8eb'),
      head: cssVar('--head', '#ffffff'),
      muted: cssVar('--muted', '#9aa3b2'),
      accent: cssVar('--accent', '#2dd4bf'),
      onAccent: cssVar('--on-accent', '#062a25'),
    };

    // 1) Дэвсгэр: өөрийн зураг (cover) эсвэл апп-ын өнгө + зөөлөн гэрэл
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, cv.width, cv.height);
    if (photo) {
      const s = Math.max(cv.width / photo.width, cv.height / photo.height);
      ctx.drawImage(photo, (cv.width - photo.width * s) / 2, (cv.height - photo.height * s) / 2, photo.width * s, photo.height * s);
      ctx.fillStyle = 'rgba(0,0,0,.28)';
      ctx.fillRect(0, 0, cv.width, cv.height);
    } else {
      const g = ctx.createRadialGradient(cv.width * 0.25, cv.height * 0.2, 0, cv.width * 0.25, cv.height * 0.2, Math.max(cv.width, cv.height) * 0.6);
      g.addColorStop(0, C.accent + '40');
      g.addColorStop(1, C.accent + '00');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, cv.width, cv.height);
    }

    // Нэгж: утсанд 390, компьютерт 1440 өргөнтэй загвараар зурж томруулна
    const k = preset.kind === 'phone' ? cv.width / 390 : cv.width / 1440;
    const F = (px: number, weight = 600) => `${weight} ${Math.round(px * k)}px ${font}`;
    const panel = (x: number, y: number, w: number, h: number) => {
      rr(ctx, x * k, y * k, w * k, h * k, 22 * k);
      ctx.fillStyle = C.panel + 'cc';
      ctx.fill();
      ctx.strokeStyle = C.line;
      ctx.lineWidth = Math.max(1, k);
      ctx.stroke();
    };

    const drawWeek = (x: number, y: number, w: number, maxEv: number, evFont: number) => {
      const colW = (w - 16) / 7;
      let bottom = y;
      days.forEach((d, i) => {
        const cx = x + 8 + i * colW;
        ctx.textAlign = 'center';
        ctx.fillStyle = C.muted;
        ctx.font = F(10, 700);
        ctx.fillText(d.label, (cx + colW / 2) * k, (y + 22) * k);
        if (d.isToday) {
          rr(ctx, (cx + colW / 2 - 13) * k, (y + 28) * k, 26 * k, 22 * k, 7 * k);
          ctx.fillStyle = C.accent;
          ctx.fill();
        }
        ctx.fillStyle = d.isToday ? C.onAccent : C.head;
        ctx.font = F(15, 800);
        ctx.fillText(String(d.date.getDate()), (cx + colW / 2) * k, (y + 45) * k);
        ctx.textAlign = 'left';
        const ev = [...d.classes.map((c) => ({ t: c.time, n: c.name, color: c.color })), ...d.tasks.filter((t) => t.status !== 'done').map((t) => ({ t: t.time, n: t.title, color: t.color }))].slice(0, maxEv);
        let ey = y + 54;
        ev.forEach((e) => {
          const eh = evFont * 2.5 + 6;
          rr(ctx, (cx + 2) * k, ey * k, (colW - 4) * k, eh * k, 5 * k);
          ctx.fillStyle = e.color;
          ctx.fill();
          ctx.fillStyle = '#0e1014';
          ctx.font = F(evFont, 700);
          ctx.fillText(e.t, (cx + 5) * k, (ey + evFont + 2) * k);
          ctx.font = F(evFont, 600);
          ctx.fillText(fit(ctx, e.n, (colW - 10) * k), (cx + 5) * k, (ey + evFont * 2.2 + 3) * k);
          ey += eh + 3;
        });
        bottom = Math.max(bottom, ey);
      });
      return bottom;
    };

    const today = days.find((d) => d.isToday) ?? days[0];
    const todayItems = [...today.classes.map((c) => ({ title: c.name, sub: c.time + (c.room ? ` · ${c.room}` : ''), color: c.color })), ...today.tasks.filter((t) => t.status !== 'done').map((t) => ({ title: t.title, sub: `Хугацаа ${t.time}`, color: t.color }))].slice(0, 5);
    const drawToday = (x: number, y: number, w: number, size: number) => {
      ctx.fillStyle = C.accent;
      ctx.font = F(11, 700);
      ctx.fillText(`ӨНӨӨДӨР · ${WEEKDAYS[(today.date.getDay() + 6) % 7].toUpperCase()}`, x * k, y * k);
      let ty = y + 16;
      if (!todayItems.length) {
        ctx.fillStyle = C.muted;
        ctx.font = F(size - 2, 500);
        ctx.fillText('Өнөөдөр чөлөөтэй — амраарай', x * k, (ty + size) * k);
        return ty + size + 10;
      }
      todayItems.forEach((it) => {
        rr(ctx, x * k, ty * k, 4 * k, (size * 2.1) * k, 2 * k);
        ctx.fillStyle = it.color;
        ctx.fill();
        ctx.fillStyle = C.head;
        ctx.font = F(size, 700);
        ctx.fillText(fit(ctx, it.title, (w - 14) * k), (x + 12) * k, (ty + size) * k);
        ctx.fillStyle = C.muted;
        ctx.font = F(size * 0.76, 500);
        ctx.fillText(it.sub, (x + 12) * k, (ty + size * 1.95) * k);
        ty += size * 2.1 + 10;
      });
      return ty;
    };

    if (preset.kind === 'phone') {
      const H = cv.height / k;
      const top = H * 0.31; // дээд хэсэг утасны цагт
      const wy = top;
      // эхлээд хэмжээг тооцоолохын тулд зурах → самбарын өндрийг мэдээд дахин зурахгүйн тулд тогтмол өндөр
      const weekH = 54 + 3 * (9 * 2.5 + 9) + 10;
      panel(14, wy, 362, weekH);
      drawWeek(14, wy, 362, 3, 9);
      const ty = wy + weekH + 16;
      const listH = 24 + Math.max(1, todayItems.length) * (16 * 2.1 + 10) + 10;
      panel(14, ty, 362, listH);
      drawToday(32, ty + 26, 326, 16);
    } else {
      const x = 1440 - 64 - 560;
      const weekH = 54 + 3 * (10.5 * 2.5 + 9) + 10;
      const listH = 24 + Math.max(1, todayItems.length) * (15 * 2.1 + 10) + 10;
      panel(x, 64, 560, 46 + weekH + listH + 20);
      ctx.fillStyle = C.head;
      ctx.font = F(20, 800);
      ctx.fillText('Энэ 7 хоног', (x + 24) * k, (64 + 36) * k);
      ctx.fillStyle = C.muted;
      ctx.font = F(13, 500);
      ctx.fillText(`${formatDay(days[0].date)} – ${days[6].date.getDate()}`, (x + 150) * k, (64 + 36) * k);
      drawWeek(x + 12, 64 + 46, 536, 3, 10.5);
      drawToday(x + 24, 64 + 46 + weekH + 20, 512, 15);
      // Зүүн доод буланд огноо
      ctx.fillStyle = C.accent;
      ctx.font = F(14, 700);
      ctx.fillText('STUDYMATE', 96 * k, (900 - 190) * k);
      ctx.fillStyle = C.head;
      ctx.font = F(64, 800);
      ctx.fillText(`${WEEKDAYS[(today.date.getDay() + 6) % 7]}, ${MONTHS[today.date.getMonth()]}ын ${today.date.getDate()}`, 96 * k, (900 - 116) * k);
    }
  }, [open, preset, photo, days]);

  function pickPhoto(f: File | undefined) {
    if (!f) return;
    const e = validateImage(f, 10);
    setErr(e);
    if (e) return;
    const img = new Image();
    img.onload = () => setPhoto(img);
    img.src = URL.createObjectURL(f);
  }

  function download() {
    canvas.current?.toBlob((b) => {
      if (!b) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = `studymate-${preset.id}-${days[0].date.toISOString().slice(0, 10)}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }, 'image/png');
  }

  return (
    <Modal open={open} onClose={onClose} title="Дэлгэцийн зураг болгох" wide>
      <div className="flex flex-wrap gap-5">
        <div className="flex min-w-[220px] flex-1 flex-col gap-4">
          <div>
            <div className="eyebrow mb-2">Төхөөрөмж</div>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button key={p.id} type="button" aria-pressed={preset.id === p.id} onClick={() => setPreset(p)} className={`chip ${preset.id === p.id ? 'chip-on' : 'chip-off'}`}>
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="eyebrow mb-2">Дэвсгэр</div>
            <div className="flex flex-wrap gap-2">
              <button type="button" aria-pressed={!photo} onClick={() => setPhoto(null)} className={`chip ${!photo ? 'chip-on' : 'chip-off'}`}>
                Апп-ын өнгө
              </button>
              <label className="chip chip-off flex cursor-pointer items-center gap-1.5">
                <ImagePlus size={14} aria-hidden="true" /> Өөрийн зураг
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} />
              </label>
            </div>
            {err && <p className="mt-2 text-sm text-danger" role="alert">{err}</p>}
          </div>
          <p className="text-xs leading-relaxed text-muted">
            Зураг таны хөтөч дээр үүснэ. Татсаны дараа утасны <b className="text-soft">Тохиргоо → Дэлгэцийн зураг</b> хэсгээс тохируулна. Хуваарь өөрчлөгдвөл дахин татаарай.
          </p>
          <button type="button" className="btn btn-primary self-start" onClick={download}>
            <Download size={15} /> PNG татах ({preset.w}×{preset.h})
          </button>
        </div>
        <div className="grid flex-1 place-items-center rounded-xl bg-raised p-3">
          <canvas ref={canvas} aria-label="Дэлгэцийн зургийн урьдчилсан харагдац" className="h-auto max-h-[460px] w-auto max-w-full rounded-lg shadow-[var(--shadow)]" />
        </div>
      </div>
    </Modal>
  );
}
