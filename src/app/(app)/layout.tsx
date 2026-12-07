import { redirect } from 'next/navigation';
import Shell from '@/components/Shell';
import { createClient } from '@/lib/supabase/server';
import { fallbackProfile } from '@/lib/profile';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
  const profile = (data as Profile | null) ?? fallbackProfile(user.id, user.email?.split('@')[0] ?? '');

  if (profile.suspended) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <div className="card max-w-md p-8 text-center">
          <h1 className="h1 mb-2">Бүртгэл түр хаагдсан</h1>
          <p className="text-soft">Таны бүртгэлийг админ түр түдгэлзүүлсэн байна. Дэлгэрэнгүйг StudyMate багаас асууна уу.</p>
        </div>
      </main>
    );
  }

  const { data: ann } = await supabase.from('announcements').select('id, message').eq('active', true).order('created_at', { ascending: false }).limit(1);

  return (
    <Shell user={{ id: user.id, email: user.email ?? '' }} profile={profile} announcement={ann?.[0] ?? null}>
      {children}
    </Shell>
  );
}
