'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Bell, Check, Download, Monitor, Moon, Sun } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { mnError } from '@/lib/hooks';
import { formatDateTime, REMINDER_OPTIONS } from '@/lib/date';
import { exportCalendar } from '@/lib/export';
import { ACCENTS, type Feedback, type ThemeMode, type TextSize } from '@/lib/types';
import { useApp } from '@/components/app-context';
import { notify } from '@/components/ReminderPoller';
import { PageHeader } from '@/components/ui';
import { isPremium } from '@/lib/profile';
import ImageUpload from '@/components/ImageUpload';

export type Tab = 'profile' | 'reminders' | 'appearance' | 'account';
const TAB_LABEL: Record<Tab, string> = { profile: 'Профайл', reminders: 'Сануулга', appearance: 'Харагдах байдал', account: 'Бүртгэл' };

export default function SettingsClient({ initialTab }: { initialTab: Tab }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Тохиргоо" />
      <div className="mb-6 flex gap-1 overflow-x-auto border-b border-line" role="tablist">
        {(Object.keys(TAB_LABEL) as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => {
              setTab(t);
              window.history.replaceState(null, '', `/settings?tab=${t}`);
            }}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm ${tab === t ? 'border-accent font-semibold text-head' : 'border-transparent text-soft hover:text-head'}`}
          >
            {TAB_LABEL[t]}
          </button>
        ))}
      </div>
      {tab === 'profile' && <ProfileTab />}
      {tab === 'reminders' && <RemindersTab />}
      {tab === 'appearance' && <AppearanceTab />}
      {tab === 'account' && <AccountTab />}
    </div>
  );
}

function ProfileTab() {
  const supabase = createClient();
  const { user, profile, setProfile, toast } = useApp();
  const [f, setF] = useState({ full_name: profile.full_name ?? '', school: profile.school ?? '', major: profile.major ?? '' });
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const patch = { full_name: f.full_name.trim() || null, school: f.school.trim() || null, major: f.major.trim() || null };
    const { error } = await supabase.from('profiles').update(patch).eq('id', user.id);
    setBusy(false);
    if (error) return toast(mnError(error), 'error');
    setProfile({ ...profile, ...patch });
    toast('Профайл хадгалагдлаа');
  }
  return (
    <form onSubmit={save} className="card flex max-w-xl flex-col gap-4 p-6">
      <ImageUpload
        bucket="avatars"
        folder={user.id}
        currentUrl={profile.avatar_url}
        maxMb={2}
        label="Профайл зураг"
        onSaved={async (url) => {
          const { error } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', user.id);
          if (error) return toast(mnError(error), 'error');
          setProfile({ ...profile, avatar_url: url });
          toast(url ? 'Профайл зураг шинэчлэгдлээ' : 'Зураг устгагдлаа');
        }}
      />
      <label className="label">
        Нэр
        <input className="input" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} maxLength={80} />
      </label>
      <label className="label">
        И-мэйл
        <input className="input opacity-70" value={user.email} readOnly />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="label">
          Сургууль
          <input className="input" value={f.school} onChange={(e) => setF({ ...f, school: e.target.value })} placeholder="СЭЗИС" maxLength={100} />
        </label>
        <label className="label">
          Мэргэжил
          <input className="input" value={f.major} onChange={(e) => setF({ ...f, major: e.target.value })} placeholder="Бизнесийн мэдээллийн систем" maxLength={100} />
        </label>
      </div>
      <button type="submit" disabled={busy} className="btn btn-primary self-start">
        Хадгалах
      </button>
    </form>
  );
}

function RemindersTab() {
  const supabase = createClient();
  const { user, profile, setProfile, toast } = useApp();
  const [sel, setSel] = useState<number[]>(profile.default_reminders ?? []);
  const [perm, setPerm] = useState<NotificationPermission | 'unsupported'>('default');
  useEffect(() => setPerm(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission), []);

  async function save(next: number[]) {
    setSel(next);
    const { error } = await supabase.from('profiles').update({ default_reminders: next }).eq('id', user.id);
    if (error) return toast(mnError(error), 'error');
    setProfile({ ...profile, default_reminders: next });
  }
  async function ask() {
    if (typeof Notification === 'undefined') return;
    const p = await Notification.requestPermission();
    setPerm(p);
    if (p === 'granted') void notify('StudyMate', 'Мэдэгдэл амжилттай идэвхжлээ 🎉', 'test');
  }
  return (
    <div className="flex flex-col gap-6">
      <section className="card p-6">
        <h2 className="section-title">Анхдагч сануулга</h2>
        <p className="mb-4 mt-1 text-sm text-muted">Шинэ ажил болон танд оноогдсон бүлгийн ажилд эдгээр хугацаанд сануулга ирнэ. Ажил бүр дээр тусад нь өөрчилж болно.</p>
        <div className="flex flex-wrap gap-2">
          {REMINDER_OPTIONS.map((o) => {
            const on = sel.includes(o.minutes);
            return (
              <button
                key={o.minutes}
                type="button"
                aria-pressed={on}
                onClick={() => save(on ? sel.filter((x) => x !== o.minutes) : [...sel, o.minutes].sort((a, b) => b - a))}
                className={`chip ${on ? 'chip-on' : 'chip-off'}`}
              >
                {on && <Check size={13} aria-hidden="true" />} {o.label}
              </button>
            );
          })}
        </div>
      </section>
      <section className="card p-6">
        <h2 className="section-title">Мэдэгдлийн суваг</h2>
        <div className="mt-4 flex flex-wrap items-center gap-4 border-b border-line2 pb-4">
          <Bell size={20} className="text-accent" aria-hidden="true" />
          <div className="min-w-[200px] flex-1">
            <div className="font-semibold text-head">Хөтөч / утасны мэдэгдэл</div>
            <div className="text-sm text-muted">
              {perm === 'granted' ? 'Идэвхтэй' : perm === 'denied' ? 'Хаагдсан — хөтчийн тохиргооноос зөвшөөрнө үү' : perm === 'unsupported' ? 'Энэ хөтөч дэмжихгүй' : 'Зөвшөөрөл өгөөгүй'}
            </div>
          </div>
          {perm === 'default' && (
            <button type="button" className="btn btn-primary" onClick={ask}>
              Зөвшөөрөх
            </button>
          )}
          {perm === 'granted' && (
            <button type="button" className="btn btn-outline" onClick={() => notify('StudyMate', 'Туршилтын сануулга', 'test')}>
              Туршиж үзэх
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-4 pt-4">
          <span className="grid h-5 w-5 place-items-center text-accent" aria-hidden="true">
            @
          </span>
          <div className="flex-1">
            <div className="font-semibold text-head">И-мэйл</div>
            <div className="text-sm text-muted">{user.email} хаяг руу апп хаалттай үед ч сануулга очно.</div>
          </div>
        </div>
        <p className="mt-4 text-xs text-muted">iPhone дээр: Safari → Хуваалцах → «Home Screen-д нэмэх»-ээр апп болгон суулгасны дараа мэдэгдэл ажиллана.</p>
      </section>
    </div>
  );
}

function AppearanceTab() {
  const { theme, setTheme } = useApp();
  const modes: { v: ThemeMode; l: string; icon: React.ReactNode; bg: string; fg: string }[] = [
    { v: 'dark', l: 'Бараан', icon: <Moon size={16} />, bg: '#0f1216', fg: '#262c34' },
    { v: 'light', l: 'Цайвар', icon: <Sun size={16} />, bg: '#f6f7f9', fg: '#ffffff' },
    { v: 'system', l: 'Системийн', icon: <Monitor size={16} />, bg: 'linear-gradient(135deg,#0f1216 50%,#f6f7f9 50%)', fg: 'transparent' },
  ];
  const sizes: { v: TextSize; l: string }[] = [
    { v: 'sm', l: 'Жижиг' },
    { v: 'md', l: 'Дунд' },
    { v: 'lg', l: 'Том' },
  ];
  return (
    <div className="flex flex-col gap-6">
      <section className="card p-6">
        <h2 className="section-title mb-4">Горим</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {modes.map((m) => (
            <button key={m.v} type="button" aria-pressed={theme.mode === m.v} onClick={() => setTheme({ mode: m.v })} className={`rounded-2xl border p-3 text-left ${theme.mode === m.v ? 'border-accent ring-2 ring-[var(--accent-line)]' : 'border-line hover:bg-raised'}`}>
              <span className="mb-3 block h-20 rounded-xl border border-line p-2.5" style={{ background: m.bg }} aria-hidden="true">
                <span className="block h-2.5 w-1/2 rounded" style={{ background: m.fg === 'transparent' ? '#8a93a0' : m.fg }} />
                <span className="mt-2 block h-6 rounded-md" style={{ background: 'var(--accent)', opacity: 0.85, width: '40%' }} />
              </span>
              <span className="flex items-center gap-2 text-sm font-semibold text-head">
                {m.icon} {m.l}
              </span>
            </button>
          ))}
        </div>
      </section>
      <section className="card p-6">
        <h2 className="section-title mb-4">Өнгө</h2>
        <div className="flex flex-wrap gap-4">
          {ACCENTS.map((a) => (
            <button key={a.value} type="button" aria-pressed={theme.accent === a.value} onClick={() => setTheme({ accent: a.value })} className="flex flex-col items-center gap-1.5 text-xs text-soft">
              <span className="grid h-11 w-11 place-items-center rounded-full text-white" style={{ background: a.swatch, boxShadow: theme.accent === a.value ? `0 0 0 3px var(--surface), 0 0 0 5px ${a.swatch}` : 'none' }}>
                {theme.accent === a.value && <Check size={18} aria-hidden="true" />}
              </span>
              {a.label}
            </button>
          ))}
        </div>
      </section>
      <section className="card p-6">
        <h2 className="section-title mb-4">Текстийн хэмжээ</h2>
        <div className="seg" role="group" aria-label="Текстийн хэмжээ">
          {sizes.map((s) => (
            <button key={s.v} type="button" aria-pressed={theme.size === s.v} className={`seg-btn ${theme.size === s.v ? 'seg-on' : ''}`} onClick={() => setTheme({ size: s.v })}>
              {s.l}
            </button>
          ))}
        </div>
        <div className="mt-5 rounded-2xl border border-accent-line bg-hero p-5">
          <div className="eyebrow text-accent">Урьдчилан харах</div>
          <div className="mt-1 font-display text-xl font-bold text-head">Маркетингийн бие даалт</div>
          <p className="text-sm text-soft">Маргааш 23:59 · Даалгавар — өөрчлөлт шууд хадгалагдана.</p>
          <button type="button" className="btn btn-primary mt-3">
            Төвлөрч эхлэх
          </button>
        </div>
      </section>
    </div>
  );
}

function AccountTab() {
  const supabase = createClient();
  const router = useRouter();
  const { profile, toast } = useApp();
  const [msg, setMsg] = useState('');
  const [mine, setMine] = useState<Feedback[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase
      .from('feedback')
      .select('*')
      .eq('user_id', profile.id)
      .order('created_at', { ascending: false })
      .limit(5)
      .then(({ data }) => setMine((data ?? []) as Feedback[]));
  }, [supabase, profile.id]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { data, error } = await supabase.from('feedback').insert({ message: msg.trim() }).select('*').single();
    setBusy(false);
    if (error) return toast(mnError(error), 'error');
    setMine((xs) => [data as Feedback, ...xs]);
    setMsg('');
    toast('Санал хүсэлт илгээгдлээ. Баярлалаа!');
  }

  async function deleteAccount() {
    const ok = window.prompt('Бүртгэл болон бүх өгөгдөл (ажил, тэмдэглэл, хуваарь) бүрмөсөн устна. Баталгаажуулахын тулд УСТГАХ гэж бичнэ үү.');
    if (ok?.trim().toUpperCase() !== 'УСТГАХ') return;
    const res = await fetch('/api/account/delete', { method: 'POST' });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) return toast(body.error ?? 'Устгаж чадсангүй', 'error');
    await supabase.auth.signOut();
    router.replace('/login');
  }

  const STATUS: Record<Feedback['status'], string> = { new: 'Шинэ', reviewing: 'Хянаж байна', resolved: 'Шийдвэрлэсэн' };

  return (
    <div className="flex flex-col gap-6">
      <section className="card flex flex-wrap items-center gap-4 p-6">
        <div className="min-w-[200px] flex-1">
          <div className="eyebrow">Багц</div>
          <div className="font-display text-xl font-bold text-head">{isPremium(profile) ? 'Premium' : 'Үнэгүй'}</div>
          <p className="text-sm text-muted">
            {isPremium(profile)
              ? profile.premium_until
                ? `${formatDateTime(profile.premium_until)} хүртэл хүчинтэй.`
                : 'Хязгааргүй бүлэг, карт, Premium загварууд нээлттэй.'
              : 'Бүх үндсэн боломж үнэгүй. Premium — хязгааргүй бүлэг, давтлагын карт, Premium загварууд.'}
          </p>
        </div>
        <Link href="/billing" className={`btn ${isPremium(profile) ? 'btn-outline' : 'btn-primary'}`}>
          {isPremium(profile) ? 'Төлбөрийн түүх' : 'Premium болох'}
        </Link>
      </section>

      <section className="card flex flex-wrap items-center gap-4 p-6">
        <div className="min-w-[200px] flex-1">
          <h2 className="section-title">Хуанли экспорт</h2>
          <p className="text-sm text-muted">Хичээлийн хуваарь, хугацаатай ажлуудаа .ics файлаар татаж Google/Apple Calendar-д оруулна.</p>
        </div>
        <button
          type="button"
          className="btn btn-outline"
          onClick={async () => {
            const n = await exportCalendar();
            toast(`${n} үйл явдал татагдлаа`);
          }}
        >
          <Download size={15} /> Татах
        </button>
      </section>

      <section className="card p-6">
        <h2 className="section-title">Санал хүсэлт</h2>
        <form onSubmit={send} className="mt-3 flex flex-col gap-3">
          <label className="sr-only" htmlFor="fb">
            Санал хүсэлт
          </label>
          <textarea id="fb" className="textarea" rows={3} maxLength={2000} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Алдаа, санал, хүсэж буй боломжоо бичээрэй…" required />
          <button type="submit" disabled={busy || !msg.trim()} className="btn btn-primary self-start">
            Илгээх
          </button>
        </form>
        {mine.length > 0 && (
          <div className="mt-4">
            {mine.map((f) => (
              <div key={f.id} className="flex items-start gap-3 border-t border-line2 py-2.5 text-sm">
                <span className="min-w-0 flex-1 text-text">{f.message}</span>
                <span className="shrink-0 text-xs text-muted">
                  {STATUS[f.status]} · {formatDateTime(f.created_at)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card border-danger p-6">
        <h2 className="section-title text-danger">Бүртгэл устгах</h2>
        <p className="mb-3 mt-1 text-sm text-muted">Таны бүх хичээл, ажил, тэмдэглэл, төвлөрлийн түүх бүрмөсөн устна. Ахлагч бол эхлээд эрхээ шилжүүлнэ үү.</p>
        <button type="button" className="btn btn-danger" onClick={deleteAccount}>
          Бүртгэлээ устгах
        </button>
      </section>
    </div>
  );
}
