'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Home, CalendarDays, ListTodo, Calendar, NotebookPen, Timer, TrendingUp, Users, Settings, Shield, LogOut, Search, Menu, X, Sun, Moon, Layers, Crown, Snowflake,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { applyTheme, resolveMode, storeTheme, type ThemePrefs } from '@/lib/theme';
import { ACCENTS, type Profile, type ThemeMode } from '@/lib/types';
import { displayName, initial, isPremium } from '@/lib/profile';
import { AppContext } from './app-context';
import ReminderPoller from './ReminderPoller';
import HolidayLayer from './HolidayLayer';
import { useHoliday } from '@/lib/holiday';

const NAV = [
  { href: '/today', label: 'Өнөөдөр', icon: Home },
  { href: '/schedule', label: 'Хичээлийн хуваарь', icon: CalendarDays },
  { href: '/tasks', label: 'Ажлууд', icon: ListTodo },
  { href: '/calendar', label: 'Хуанли', icon: Calendar },
  { href: '/notes', label: 'Тэмдэглэл', icon: NotebookPen },
  { href: '/review', label: 'Давтлага', icon: Layers },
  { href: '/focus', label: 'Төвлөрөх', icon: Timer },
  { href: '/progress', label: 'Ахиц', icon: TrendingUp },
  { href: '/groups', label: 'Бүлгүүд', icon: Users },
];
const MOBILE_NAV = ['/today', '/schedule', '/review', '/groups'].map((h) => NAV.find((n) => n.href === h)!);
const MODES: { value: ThemeMode; label: string }[] = [
  { value: 'dark', label: 'Бараан' },
  { value: 'light', label: 'Цайвар' },
  { value: 'system', label: 'Систем' },
];

type Toast = { id: number; text: string; tone: 'ok' | 'error' };

export default function Shell({
  user,
  profile: initialProfile,
  announcement,
  children,
}: {
  user: { id: string; email: string };
  profile: Profile;
  announcement: { id: string; message: string } | null;
  children: React.ReactNode;
}) {
  const supabase = createClient();
  const pathname = usePathname();
  const router = useRouter();
  const [profile, setProfile] = useState(initialProfile);
  const [theme, setThemeState] = useState<ThemePrefs>({ mode: initialProfile.theme_mode, accent: initialProfile.accent, size: initialProfile.text_size });
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [drawer, setDrawer] = useState(false);
  const [q, setQ] = useState('');
  const [hiddenNotice, setHiddenNotice] = useState<string | null>(null);
  const holiday = useHoliday();

  // Профайлд хадгалсан загварыг хэрэглэнэ (өөр төхөөрөмж дээр сольсон байж болно)
  useEffect(() => {
    const t = { mode: initialProfile.theme_mode, accent: initialProfile.accent, size: initialProfile.text_size };
    applyTheme(t);
    storeTheme(t);
    try {
      setHiddenNotice(localStorage.getItem('sm-notice-hidden'));
    } catch {}
    void supabase.rpc('touch_last_seen');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // "Системийн дагуу" үед төхөөрөмжийн горим солигдвол дагана
  useEffect(() => {
    if (theme.mode !== 'system' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme(theme);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [theme]);

  useEffect(() => setDrawer(false), [pathname]);

  const toast = useCallback((text: string, tone: 'ok' | 'error' = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);

  const themeRef = useRef(theme);
  const setTheme = useCallback(
    (patch: Partial<ThemePrefs>) => {
      const next = { ...themeRef.current, ...patch };
      themeRef.current = next;
      setThemeState(next);
      applyTheme(next);
      storeTheme(next);
      setProfile((p) => ({ ...p, theme_mode: next.mode, accent: next.accent, text_size: next.size }));
      void supabase
        .from('profiles')
        .update({ theme_mode: next.mode, accent: next.accent, text_size: next.size })
        .eq('id', user.id)
        .then(({ error }) => {
          if (error) toast('Загварын тохиргоог хадгалж чадсангүй', 'error');
        });
    },
    [supabase, user.id, toast],
  );

  const ctx = useMemo(() => ({ user, profile, setProfile, theme, setTheme, toast }), [user, profile, theme, setTheme, toast]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + '/');
  const dark = typeof window !== 'undefined' ? resolveMode(theme.mode) === 'dark' : theme.mode !== 'light';

  async function signOut() {
    await supabase.auth.signOut();
    router.replace('/login');
    router.refresh();
  }

  const sidebar = (
    <nav aria-label="Үндсэн цэс" className="flex h-full flex-col gap-0.5 px-3.5 py-5">
      <Link href="/today" className="mb-4 flex items-center gap-2.5 px-2.5">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent font-display text-sm font-extrabold text-on-accent">S</span>
        <span className="font-display text-base font-bold text-head">StudyMate</span>
      </Link>
      <form
        role="search"
        className="mb-3 px-1"
        onSubmit={(e) => {
          e.preventDefault();
          if (q.trim()) router.push(`/search?q=${encodeURIComponent(q.trim())}`);
        }}
      >
        <label className="flex h-9 items-center gap-2 rounded-[10px] border border-fieldline bg-field px-2.5 text-muted">
          <Search size={15} aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Хайх…" aria-label="Ажил, тэмдэглэлээс хайх" className="w-full min-w-0 bg-transparent text-sm text-text outline-none placeholder:text-muted" />
        </label>
      </form>
      {NAV.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={isActive(href) ? 'page' : undefined}
          className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition ${
            isActive(href) ? 'bg-raised font-semibold text-head shadow-[inset_3px_0_0_var(--accent)]' : 'text-soft hover:bg-raised hover:text-head'
          }`}
        >
          <Icon size={16} aria-hidden="true" />
          {label}
        </Link>
      ))}

      {holiday.info && (
        <button
          type="button"
          aria-pressed={holiday.on}
          onClick={holiday.toggle}
          className={`mx-1 mt-4 rounded-xl border px-3 py-2.5 text-left transition ${holiday.on ? 'border-accent-line bg-accent-soft text-head' : 'border-dashed border-accent-line text-soft hover:text-head'}`}
        >
          <span className="flex items-center gap-2 text-sm font-bold">
            <Snowflake size={16} className="text-accent" aria-hidden="true" /> {holiday.info.title}
          </span>
          <span className="mt-0.5 block text-xs opacity-85">
            {holiday.info.daysLeft > 0 ? `${holiday.info.daysLeft} хоног үлдлээ · ` : 'Баярын мэнд! · '}
            {holiday.on ? 'Энгийн загвар руу буцах' : 'Баярын загвар асаах'}
          </span>
        </button>
      )}

      <div className="mt-auto flex flex-col gap-2.5 border-t border-line px-2.5 pb-1 pt-4">
        <div className="eyebrow">Харагдах байдал</div>
        <div role="group" aria-label="Горим" className="seg w-full">
          {MODES.map((m) => (
            <button key={m.value} type="button" aria-pressed={theme.mode === m.value} onClick={() => setTheme({ mode: m.value })} className={`seg-btn flex-1 px-0 text-xs ${theme.mode === m.value ? 'seg-on' : ''}`}>
              {m.label}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Үндсэн өнгө" className="flex gap-2.5 px-0.5">
          {ACCENTS.map((a) => (
            <button
              key={a.value}
              type="button"
              aria-label={a.label}
              aria-pressed={theme.accent === a.value}
              onClick={() => setTheme({ accent: a.value })}
              className="h-[22px] w-[22px] rounded-full"
              style={{ background: a.swatch, boxShadow: theme.accent === a.value ? `0 0 0 2px var(--side), 0 0 0 4px ${a.swatch}` : 'none' }}
            />
          ))}
        </div>
      </div>
      <Link href="/settings" className="mt-3 flex items-center gap-2.5 rounded-xl border border-line px-2.5 py-2 hover:bg-raised">
        <Avatar profile={profile} size={30} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-head">{displayName(profile)}</span>
          <span className="block text-[11px] text-muted">{isPremium(profile) ? 'Premium' : 'Үнэгүй багц'}</span>
        </span>
      </Link>
      <Link href="/billing" aria-current={isActive('/billing') ? 'page' : undefined} className={`mt-1 flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm ${isActive('/billing') ? 'bg-raised font-semibold text-head' : 'text-soft hover:text-head'}`}>
        <Crown size={16} aria-hidden="true" className={isPremium(profile) ? 'text-accent' : ''} /> Багц ба төлбөр
      </Link>
      <Link href="/settings" aria-current={isActive('/settings') ? 'page' : undefined} className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm ${isActive('/settings') ? 'bg-raised font-semibold text-head' : 'text-soft hover:text-head'}`}>
        <Settings size={16} aria-hidden="true" /> Тохиргоо
      </Link>
      {profile.role === 'admin' && (
        <Link href="/admin" aria-current={isActive('/admin') ? 'page' : undefined} className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm ${isActive('/admin') ? 'bg-raised font-semibold text-head' : 'text-soft hover:text-head'}`}>
          <Shield size={16} aria-hidden="true" /> Админ
        </Link>
      )}
      <button type="button" onClick={signOut} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-soft hover:text-head">
        <LogOut size={16} aria-hidden="true" /> Гарах
      </button>
    </nav>
  );

  return (
    <AppContext.Provider value={ctx}>
      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-[232px] shrink-0 overflow-y-auto border-r border-line bg-side lg:block">{sidebar}</aside>

        {drawer && (
          <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Цэс">
            <button type="button" aria-label="Цэс хаах" className="absolute inset-0 bg-black/50" onClick={() => setDrawer(false)} />
            <aside className="absolute inset-y-0 left-0 w-[260px] overflow-y-auto border-r border-line bg-side">{sidebar}</aside>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-side px-4 py-3 lg:hidden">
            <button type="button" className="btn-icon h-9 w-9" aria-label="Цэс нээх" onClick={() => setDrawer(true)}>
              <Menu size={18} />
            </button>
            <span className="font-display text-base font-bold text-head">StudyMate</span>
            <button type="button" className="btn-icon ml-auto h-9 w-9" aria-label={dark ? 'Цайвар горим' : 'Бараан горим'} onClick={() => setTheme({ mode: dark ? 'light' : 'dark' })}>
              {dark ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </header>

          {announcement && hiddenNotice !== announcement.id && (
            <div className="flex items-start gap-3 border-b border-accent-line bg-accent-soft px-5 py-2.5 text-sm text-head lg:px-10">
              <span className="flex-1">{announcement.message}</span>
              <button
                type="button"
                aria-label="Мэдэгдэл хаах"
                onClick={() => {
                  setHiddenNotice(announcement.id);
                  try {
                    localStorage.setItem('sm-notice-hidden', announcement.id);
                  } catch {}
                }}
              >
                <X size={16} />
              </button>
            </div>
          )}

          <main className="flex-1 px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-10 lg:pt-8">{children}</main>
        </div>

        <nav aria-label="Доод цэс" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-side pb-[env(safe-area-inset-bottom)] lg:hidden">
          {MOBILE_NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} aria-current={isActive(href) ? 'page' : undefined} className={`flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] ${isActive(href) ? 'font-semibold text-accent' : 'text-muted'}`}>
              <Icon size={19} aria-hidden="true" />
              {label === 'Хичээлийн хуваарь' ? 'Хуваарь' : label}
            </Link>
          ))}
        </nav>

        <div aria-live="polite" className="fixed bottom-20 right-4 z-50 flex flex-col gap-2 lg:bottom-6">
          {toasts.map((t) => (
            <div key={t.id} className={`max-w-xs rounded-xl border px-4 py-3 text-sm shadow-[var(--shadow)] ${t.tone === 'error' ? 'border-danger bg-surface text-danger' : 'border-accent-line bg-surface text-head'}`}>
              {t.text}
            </div>
          ))}
        </div>
        <ReminderPoller onReminder={(text) => toast(text)} />
        {holiday.on && <HolidayLayer />}
      </div>
    </AppContext.Provider>
  );
}

/** Профайл зураг (Supabase Storage) эсвэл нэрийн эхний үсэг */
export function Avatar({ profile, size = 32 }: { profile: Pick<Profile, 'full_name' | 'avatar_url'>; size?: number }) {
  return profile.avatar_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={profile.avatar_url} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span aria-hidden="true" className="grid shrink-0 place-items-center rounded-full bg-accent-soft font-semibold text-accent" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {initial(profile.full_name)}
    </span>
  );
}
