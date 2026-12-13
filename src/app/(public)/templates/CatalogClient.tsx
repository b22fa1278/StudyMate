'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Crown, FileText, Search, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { mnError } from '@/lib/hooks';
import { formatDateTime } from '@/lib/date';
import { categoryLabel, TEMPLATE_CATEGORIES } from '@/lib/format';
import type { TemplateCard } from '@/lib/types';

const PAGE_SIZE = 9;
const SORTS = [
  { v: 'new', l: 'Шинэ нь эхэндээ' },
  { v: 'old', l: 'Хуучин нь эхэндээ' },
  { v: 'popular', l: 'Түгээмэл' },
  { v: 'name', l: 'Нэрээр (А-Я)' },
];
const TIERS = [
  { v: 'all', l: 'Бүгд' },
  { v: 'free', l: 'Үнэгүй' },
  { v: 'premium', l: 'Premium' },
];

type Filters = { q: string; cat: string; tier: string; sort: string; page: number };

/**
 * Зочинд нээлттэй загварын каталог.
 * Хайлт · ангилал · үнэ (Үнэгүй/Premium) · эрэмбэ · хуудаслалт — бүгд серверт (search_templates RPC).
 * Шүүлтүүр URL-д хадгалагдана: холбоосыг хуваалцахад яг ижил үр дүн гарна.
 */
export default function CatalogClient({ initial }: { initial: Record<string, string | undefined> }) {
  const supabase = createClient();
  const router = useRouter();
  const pathname = usePathname();
  const [f, setF] = useState<Filters>({
    q: initial.q ?? '',
    cat: initial.cat ?? '',
    tier: TIERS.some((t) => t.v === initial.tier) ? initial.tier! : 'all',
    sort: SORTS.some((s) => s.v === initial.sort) ? initial.sort! : 'new',
    page: Math.max(1, Number(initial.page) || 1),
  });
  const [term, setTerm] = useState(f.q); // бичиж буй утга (debounce хийгээд f.q руу)
  const [rows, setRows] = useState<TemplateCard[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  // Бичиж дууссанаас 300мс дараа хайна
  useEffect(() => {
    const t = setTimeout(() => setF((x) => (x.q === term.trim() ? x : { ...x, q: term.trim(), page: 1 })), 300);
    return () => clearTimeout(t);
  }, [term]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (f.q) params.set('q', f.q);
    if (f.cat) params.set('cat', f.cat);
    if (f.tier !== 'all') params.set('tier', f.tier);
    if (f.sort !== 'new') params.set('sort', f.sort);
    if (f.page > 1) params.set('page', String(f.page));
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });

    let cancelled = false;
    setLoading(true);
    setError(null);
    supabase
      .rpc('search_templates', { p_q: f.q, p_category: f.cat || null, p_tier: f.tier, p_sort: f.sort, p_page: f.page, p_page_size: PAGE_SIZE })
      .then(({ data, error: err }) => {
        if (cancelled) return;
        if (err) setError(mnError(err));
        const list = (data ?? []) as TemplateCard[];
        setRows(list);
        setTotal(list[0]?.total_count ?? 0);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f, reload]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const set = (patch: Partial<Filters>) => setF((x) => ({ ...x, ...patch, page: patch.page ?? 1 }));
  const filtered = f.q || f.cat || f.tier !== 'all';
  const pageList = useMemo(() => Array.from({ length: pages }, (_, i) => i + 1).filter((p) => p === 1 || p === pages || Math.abs(p - f.page) <= 1), [pages, f.page]);

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-10">
      <h1 className="h1">Загварын сан</h1>
      <p className="mt-1 text-soft">Лекц, шалгалт, төсөлд зориулсан бэлэн тэмдэглэлийн загварууд. Бүртгэлгүйгээр үзэж, хайж болно.</p>

      <div className="mt-6 flex flex-col gap-3">
        <div className="flex flex-wrap gap-3">
          <label className="relative min-w-[220px] flex-1">
            <span className="sr-only">Загвар хайх</span>
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input className="input h-11 pl-10 pr-9" placeholder="Нэр, тайлбараар хайх…" value={term} onChange={(e) => setTerm(e.target.value)} />
            {term && (
              <button type="button" aria-label="Хайлт цэвэрлэх" className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-head" onClick={() => setTerm('')}>
                <X size={16} />
              </button>
            )}
          </label>
          <div className="seg h-11 items-center" role="group" aria-label="Үнэ">
            {TIERS.map((t) => (
              <button key={t.v} type="button" aria-pressed={f.tier === t.v} onClick={() => set({ tier: t.v })} className={`seg-btn ${f.tier === t.v ? 'seg-on' : ''}`}>
                {t.l}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm text-muted">
            <span className="whitespace-nowrap">Эрэмбэ</span>
            <select className="input h-11 w-auto" value={f.sort} onChange={(e) => set({ sort: e.target.value })}>
              {SORTS.map((s) => (
                <option key={s.v} value={s.v}>
                  {s.l}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Ангилал">
          <button type="button" aria-pressed={!f.cat} onClick={() => set({ cat: '' })} className={`chip ${!f.cat ? 'chip-on' : 'chip-off'}`}>
            Бүх ангилал
          </button>
          {TEMPLATE_CATEGORIES.map((c) => (
            <button key={c.value} type="button" aria-pressed={f.cat === c.value} onClick={() => set({ cat: c.value })} className={`chip ${f.cat === c.value ? 'chip-on' : 'chip-off'}`}>
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-3 mt-6 text-sm text-muted" aria-live="polite">
        {!loading && !error && `${total} загвар олдлоо`}
      </div>

      {error ? (
        <div className="card p-8 text-center" role="alert">
          <p className="mb-3 text-danger">{error}</p>
          <button type="button" className="btn btn-outline" onClick={() => setReload((n) => n + 1)}>
            Дахин оролдох
          </button>
        </div>
      ) : loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Ачаалж байна">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="card h-[250px] animate-pulse bg-raised" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 px-6 py-14 text-center">
          <Search size={28} className="text-muted" aria-hidden="true" />
          <div className="font-semibold text-head">{f.q ? `«${f.q}» гэсэн загвар олдсонгүй` : 'Энэ шүүлтүүрт тохирох загвар алга'}</div>
          <p className="max-w-sm text-sm text-muted">Өөр түлхүүр үгээр хайх эсвэл шүүлтүүрээ цэвэрлээд үзээрэй.</p>
          {filtered && (
            <button
              type="button"
              className="btn btn-outline mt-2"
              onClick={() => {
                setTerm('');
                setF({ q: '', cat: '', tier: 'all', sort: f.sort, page: 1 });
              }}
            >
              Шүүлтүүр цэвэрлэх
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((t) => (
            <Link key={t.id} href={`/templates/${t.id}`} className="card anim-rise group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:border-accent-line">
              <div className="relative aspect-[16/7] bg-raised">
                {t.cover_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={t.cover_url} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="grid h-full place-items-center" style={{ background: 'linear-gradient(135deg, var(--accent-soft), transparent)' }}>
                    <FileText size={28} className="text-accent" aria-hidden="true" />
                  </div>
                )}
                {t.is_premium && (
                  <span className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-[11px] font-bold text-on-accent">
                    <Crown size={12} aria-hidden="true" /> Premium
                  </span>
                )}
              </div>
              <div className="flex flex-1 flex-col p-5">
                <div className="eyebrow">{categoryLabel(t.category)}</div>
                <h2 className="mt-1 font-semibold text-head group-hover:text-accent">{t.name}</h2>
                <p className="mt-1 line-clamp-2 flex-1 text-sm text-muted">{t.description}</p>
                <div className="mt-4 flex items-center gap-3 text-xs text-muted">
                  <span>{t.block_count} блок</span>
                  <span>· {t.uses} удаа ашигласан</span>
                  <span className="ml-auto">{formatDateTime(t.created_at).split(' ')[0]}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {!loading && pages > 1 && (
        <nav aria-label="Хуудаслалт" className="mt-8 flex items-center justify-center gap-1.5">
          <button type="button" className="btn-icon h-9 w-9" aria-label="Өмнөх хуудас" disabled={f.page <= 1} onClick={() => set({ page: f.page - 1 })}>
            <ChevronLeft size={16} />
          </button>
          {pageList.map((p, i) => (
            <span key={p} className="flex items-center gap-1.5">
              {i > 0 && p - pageList[i - 1] > 1 && <span className="px-1 text-muted">…</span>}
              <button type="button" aria-current={p === f.page ? 'page' : undefined} onClick={() => set({ page: p })} className={`h-9 min-w-9 rounded-[10px] px-3 text-sm ${p === f.page ? 'bg-accent font-semibold text-on-accent' : 'border border-fieldline text-soft hover:text-head'}`}>
                {p}
              </button>
            </span>
          ))}
          <button type="button" className="btn-icon h-9 w-9" aria-label="Дараагийн хуудас" disabled={f.page >= pages} onClick={() => set({ page: f.page + 1 })}>
            <ChevronRight size={16} />
          </button>
        </nav>
      )}
    </div>
  );
}
