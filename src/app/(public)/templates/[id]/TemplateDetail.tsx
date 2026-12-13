'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowLeft, Crown, FileText, Lock, Plus } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { cloneBlocks } from '@/lib/blocks';
import { mnError } from '@/lib/hooks';
import { categoryLabel } from '@/lib/format';
import BlocksView from '@/components/BlocksView';
import type { Detail } from './page';

export default function TemplateDetail({ t, loggedIn }: { t: Detail; loggedIn: boolean }) {
  const supabase = createClient();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Загвараас шинэ тэмдэглэл үүсгээд засварлагч руу шилжинэ
  async function use() {
    if (!t.blocks) return;
    setBusy(true);
    setError(null);
    const { data, error: err } = await supabase.from('notes').insert({ title: t.name, blocks: cloneBlocks(t.blocks) }).select('id').single();
    if (err || !data) {
      setBusy(false);
      return setError(mnError(err));
    }
    void supabase.rpc('bump_template_use', { p_id: t.id });
    router.push(`/notes/${data.id}`);
  }

  return (
    <div className="mx-auto max-w-4xl px-5 py-10 sm:px-10">
      <Link href="/templates" className="mb-6 inline-flex items-center gap-1.5 text-sm text-soft hover:text-head">
        <ArrowLeft size={15} /> Загварын сан
      </Link>

      <div className="card overflow-hidden">
        <div className="relative aspect-[16/5] bg-raised">
          {t.cover_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={t.cover_url} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="grid h-full place-items-center" style={{ background: 'linear-gradient(135deg, var(--accent-soft), transparent)' }}>
              <FileText size={36} className="text-accent" aria-hidden="true" />
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-start gap-4 p-6 sm:p-8">
          <div className="min-w-[240px] flex-1">
            <div className="eyebrow flex items-center gap-2">
              {categoryLabel(t.category)}
              {t.is_premium && (
                <span className="flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[10px] text-on-accent">
                  <Crown size={11} aria-hidden="true" /> Premium
                </span>
              )}
            </div>
            <h1 className="h1 mt-1">{t.name}</h1>
            <p className="mt-2 text-soft">{t.description}</p>
            <p className="mt-2 text-xs text-muted">
              {t.block_count} блок · {t.uses} удаа ашигласан
            </p>
          </div>
          <div className="flex flex-col items-stretch gap-2">
            {!loggedIn ? (
              <Link href={`/login?next=${encodeURIComponent(`/templates/${t.id}`)}`} className="btn btn-primary">
                Нэвтэрч ашиглах
              </Link>
            ) : t.locked ? (
              <Link href="/billing" className="btn btn-primary">
                <Crown size={15} /> Premium болох
              </Link>
            ) : (
              <button type="button" className="btn btn-primary" onClick={use} disabled={busy}>
                <Plus size={15} /> {busy ? 'Үүсгэж байна…' : 'Тэмдэглэл үүсгэх'}
              </button>
            )}
            {error && <p className="text-sm text-danger" role="alert">{error}</p>}
          </div>
        </div>
      </div>

      <section className="card mt-6 p-6 sm:p-8">
        <h2 className="section-title mb-4">Урьдчилан харах</h2>
        {t.locked || !t.blocks ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center">
            <Lock size={26} className="text-muted" aria-hidden="true" />
            <div className="font-semibold text-head">Premium загвар</div>
            <p className="max-w-sm text-sm text-muted">Агуулгыг Premium хэрэглэгч харж, ашиглана. Нэг сарын Premium нь бүх Premium загварыг нээнэ.</p>
            <Link href={loggedIn ? '/billing' : '/pricing'} className="btn btn-outline mt-2">
              Үнэ харах
            </Link>
          </div>
        ) : (
          <BlocksView blocks={t.blocks} />
        )}
      </section>
    </div>
  );
}
