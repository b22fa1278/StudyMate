import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { Block } from '@/lib/types';
import TemplateDetail from './TemplateDetail';

export const metadata: Metadata = { title: 'Загвар' };
export const dynamic = 'force-dynamic';

export type Detail = {
  id: string;
  name: string;
  category: string;
  description: string | null;
  is_premium: boolean;
  cover_url: string | null;
  uses: number;
  created_at: string;
  block_count: number;
  locked: boolean;
  blocks: Block[] | null;
};

export default async function TemplatePage({ params }: { params: { id: string } }) {
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) notFound();
  const supabase = createClient();
  const [{ data }, { data: auth }] = await Promise.all([supabase.rpc('template_detail', { p_id: params.id }), supabase.auth.getUser()]);
  const t = (data as Detail[] | null)?.[0];
  if (!t) notFound();
  return <TemplateDetail t={t} loggedIn={!!auth.user} />;
}
