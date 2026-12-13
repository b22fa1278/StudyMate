import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import PublicNav from './PublicNav';

export const dynamic = 'force-dynamic';

/** Зочин (бүртгэлгүй) хэрэглэгчид зориулсан хэсгийн бүрхүүл: дээд цэс + доод хэсэг */
export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const {
    data: { user },
  } = await createClient().auth.getUser();
  return (
    <div className="flex min-h-screen flex-col">
      <PublicNav loggedIn={!!user} />
      <main className="flex-1">{children}</main>
      <footer className="border-t border-line px-5 py-8 text-sm text-muted sm:px-10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4">
          <span className="font-display font-bold text-head">StudyMate</span>
          <span>Оюутанд зориулсан монгол хэл дээрх суралцах төлөвлөгч</span>
          <nav aria-label="Доод цэс" className="ml-auto flex gap-4">
            <Link href="/templates" className="hover:text-head">Загварууд</Link>
            <Link href="/pricing" className="hover:text-head">Үнэ</Link>
            <Link href={user ? '/today' : '/login'} className="hover:text-head">{user ? 'Апп' : 'Нэвтрэх'}</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
