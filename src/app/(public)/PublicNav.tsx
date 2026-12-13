'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';

const LINKS = [
  { href: '/', label: 'Нүүр' },
  { href: '/templates', label: 'Загварын сан' },
  { href: '/pricing', label: 'Үнэ' },
];

export default function PublicNav({ loggedIn }: { loggedIn: boolean }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const active = (h: string) => (h === '/' ? path === '/' : path.startsWith(h));

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg">
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-5 py-3.5 sm:px-10">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent font-display text-sm font-extrabold text-on-accent">S</span>
          <span className="font-display text-lg font-bold text-head">StudyMate</span>
        </Link>
        <nav aria-label="Үндсэн цэс" className="hidden gap-1 md:flex">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} aria-current={active(l.href) ? 'page' : undefined} className={`rounded-lg px-3 py-1.5 text-sm ${active(l.href) ? 'bg-raised font-semibold text-head' : 'text-soft hover:text-head'}`}>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto hidden items-center gap-2 md:flex">
          {loggedIn ? (
            <Link href="/today" className="btn btn-primary h-9">
              Апп нээх
            </Link>
          ) : (
            <>
              <Link href="/login" className="btn btn-outline h-9">
                Нэвтрэх
              </Link>
              <Link href="/login?mode=signup" className="btn btn-primary h-9">
                Үнэгүй эхлэх
              </Link>
            </>
          )}
        </div>
        <button type="button" className="btn-icon ml-auto h-9 w-9 md:hidden" aria-label={open ? 'Цэс хаах' : 'Цэс нээх'} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>
      {open && (
        <nav aria-label="Гар утасны цэс" className="anim-rise flex flex-col gap-1 border-t border-line px-5 py-3 md:hidden">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={`rounded-lg px-3 py-2.5 text-sm ${active(l.href) ? 'bg-raised font-semibold text-head' : 'text-soft'}`}>
              {l.label}
            </Link>
          ))}
          <Link href={loggedIn ? '/today' : '/login'} className="btn btn-primary mt-2">
            {loggedIn ? 'Апп нээх' : 'Нэвтрэх / Бүртгүүлэх'}
          </Link>
        </nav>
      )}
    </header>
  );
}
