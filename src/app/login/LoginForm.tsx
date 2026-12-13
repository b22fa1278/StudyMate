'use client';

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import Mate, { type MatePose } from '@/components/Mate';
import { useHoliday } from '@/lib/holiday';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

const ERRORS: Record<string, string> = {
  'Invalid login credentials': 'И-мэйл эсвэл нууц үг буруу байна.',
  'User already registered': 'Энэ и-мэйлээр бүртгэл үүссэн байна. Нэвтэрнэ үү.',
  'Email not confirmed': 'И-мэйлээ баталгаажуулна уу. Танд ирсэн захидлыг шалгаарай.',
  'Password should be at least 6 characters.': 'Нууц үг дор хаяж 6 тэмдэгт байна.',
};
const mn = (msg: string) => ERRORS[msg] ?? msg;

export default function LoginForm({ next, error, initialMode = 'signin' }: { next: string; error?: string; initialMode?: 'signin' | 'signup' }) {
  const router = useRouter();
  const supabase = createClient();
  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'error' | 'ok'; text: string } | null>(
    error ? { tone: 'error', text: 'Нэвтрэхэд алдаа гарлаа. Дахин оролдоно уу.' } : null,
  );
  const safeNext = next.startsWith('/') && !next.startsWith('//') ? next : '/today';
  // Мэйтийн төлөв: аль талбар идэвхтэй, нүд хаашаа харах, баярлах эсэх
  const [focus, setFocus] = useState<'' | 'text' | 'pw'>('');
  const [showPw, setShowPw] = useState(false);
  const [look, setLook] = useState({ x: 0, y: 0 });
  const [happy, setHappy] = useState(false);
  const hat = useHoliday().on;

  const pose: MatePose = happy ? 'happy' : focus === 'pw' ? (showPw ? 'peek' : 'cover') : 'idle';
  const eyes = focus === 'text' ? { x: -7 + Math.min(14, email.length * 0.6), y: 9 } : look;
  const speech = happy
    ? 'Тавтай морил!'
    : focus === 'pw'
      ? showPw
        ? 'Жаахан шагайлаа...'
        : 'Харахгүй ээ, бич!'
      : focus === 'text'
        ? 'Бичээрэй, харж байна'
        : hat
          ? 'Шинэ оны мэнд!'
          : 'Хамтдаа суралцъя!';

  function onMove(e: React.MouseEvent<HTMLElement>) {
    if (focus) return;
    const r = e.currentTarget.getBoundingClientRect();
    const k = (v: number) => Math.max(-9, Math.min(9, v));
    setLook({ x: k((e.clientX - (r.left + r.width / 2)) / 50), y: k((e.clientY - (r.top + 220)) / 50) });
  }
  const textFocus = { onFocus: () => setFocus('text' as const), onBlur: () => setFocus('') };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    if (mode === 'forgot') {
      // Supabase сэргээх холбоос илгээнэ → /auth/callback → /reset-password хуудсанд шинэ нууц үг оруулна
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      setBusy(false);
      // Бүртгэлтэй эсэхийг задруулахгүйн тулд ижил мессеж харуулна
      if (error && !/rate limit/i.test(error.message)) return setMsg({ tone: 'error', text: mn(error.message) });
      return setMsg({ tone: 'ok', text: error ? 'Хэт олон удаа оролдлоо. Хэдэн минутын дараа дахин оролдоно уу.' : 'Хэрэв энэ и-мэйлээр бүртгэл байгаа бол нууц үг сэргээх холбоос илгээгдлээ.' });
    }
    if (name.trim().length < 2 && mode === 'signup') {
      setBusy(false);
      return setMsg({ tone: 'error', text: 'Нэрээ 2-оос дээш тэмдэгтээр оруулна уу.' });
    }
    if (mode === 'signin') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMsg({ tone: 'error', text: mn(error.message) });
      else {
        setHappy(true);
        router.replace(safeNext);
        router.refresh();
      }
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: name.trim() },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
        },
      });
      if (error) setMsg({ tone: 'error', text: mn(error.message) });
      else if (data.session) {
        router.replace(safeNext);
        router.refresh();
      } else setMsg({ tone: 'ok', text: 'Баталгаажуулах холбоос таны и-мэйл рүү илгээгдлээ.' });
    }
    setBusy(false);
  }

  async function google() {
    setBusy(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}` },
    });
    if (error) {
      setMsg({ tone: 'error', text: mn(error.message) });
      setBusy(false);
    }
  }

  return (
    <main onMouseMove={onMove} className="relative flex min-h-screen flex-col overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-10 h-[520px] w-[760px] -translate-x-1/2 rounded-full bg-accent-soft blur-[110px]" />

      <header className="relative flex items-center gap-2.5 px-6 py-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-accent font-display text-sm font-extrabold text-on-accent">S</span>
          <span className="font-display text-lg font-bold text-head">StudyMate</span>
        </Link>
        <Link href="/templates" className="ml-auto text-sm font-semibold text-accent hover:underline">
          Загварын сан
        </Link>
      </header>

      <div className="relative flex flex-1 justify-center px-4 pb-10 pt-[185px]">
        <div className="relative w-full max-w-[400px]">
          {/* Мэйт картын ЦААНА (z-index бага) байрлаж, дээд ирмэгээс нь шагайна */}
          <div aria-hidden="true" className={`absolute left-1/2 top-[-215px] z-0 -ml-[150px] w-[300px] ${focus || happy ? 'mate-still' : 'mate-drift'}`}>
            <div className={happy ? 'mate-jump' : 'mate-bob'}>
              <Mate pose={pose} lookX={eyes.x} lookY={eyes.y} hat={hat} />
            </div>
            <div className="absolute left-[262px] top-[22px] whitespace-nowrap rounded-xl rounded-bl-[4px] border border-fieldline bg-raised px-3 py-2 text-[13px] font-semibold text-head shadow-[var(--shadow)]">{speech}</div>
          </div>

          <div className="relative z-10 rounded-2xl border border-line p-6 shadow-[var(--shadow)] backdrop-blur-xl sm:p-7" style={{ background: 'color-mix(in srgb, var(--surface) 78%, transparent)' }}>
            {mode === 'forgot' ? (
              <div className="mb-5">
                <h1 className="font-display text-2xl font-bold text-head">Нууц үг сэргээх</h1>
                <p className="mt-1 text-sm text-muted">Бүртгэлтэй и-мэйлээ оруулбал шинэ нууц үг тохируулах холбоос илгээнэ.</p>
              </div>
            ) : (
              <>
                <h1 className="font-display text-2xl font-bold text-head">{mode === 'signin' ? 'Тавтай морил' : 'Бүртгэл үүсгэх'}</h1>
                <p className="mb-5 mt-1 text-sm text-muted">{mode === 'signin' ? 'Хуваарь, ажил, сануулга — нэг дор.' : '30 секундэд бүртгүүлээд эхлээрэй.'}</p>
                <div className="seg mb-5 grid w-full grid-cols-2" role="tablist" aria-label="Нэвтрэх эсвэл бүртгүүлэх">
                  <button type="button" role="tab" aria-selected={mode === 'signin'} onClick={() => setMode('signin')} className={`seg-btn ${mode === 'signin' ? 'seg-on' : ''}`}>
                    Нэвтрэх
                  </button>
                  <button type="button" role="tab" aria-selected={mode === 'signup'} onClick={() => setMode('signup')} className={`seg-btn ${mode === 'signup' ? 'seg-on' : ''}`}>
                    Бүртгүүлэх
                  </button>
                </div>
              </>
            )}

            <form onSubmit={submit} className="flex flex-col gap-4">
              {mode === 'signup' && (
                <label className="label">
                  Нэр
                  <input className="input h-11" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" {...textFocus} />
                </label>
              )}
              <label className="label">
                И-мэйл
                <input className="input h-11" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" {...textFocus} />
              </label>
              {mode !== 'forgot' && (
                <label className="label">
                  <span className="flex items-center justify-between">
                    Нууц үг
                    {mode === 'signin' && (
                      <button
                        type="button"
                        className="text-xs text-accent hover:underline"
                        onClick={() => {
                          setMode('forgot');
                          setMsg(null);
                        }}
                      >
                        Мартсан?
                      </button>
                    )}
                  </span>
                  <span className="relative block">
                    <input
                      className="input h-11 pr-12"
                      type={showPw ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onFocus={() => setFocus('pw')}
                      onBlur={() => setFocus('')}
                      required
                      minLength={6}
                      autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    />
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setShowPw((v) => !v)}
                      aria-label={showPw ? 'Нууц үг нуух' : 'Нууц үг харах'}
                      className="absolute right-1 top-1 grid h-9 w-9 place-items-center rounded-lg text-muted hover:text-head"
                    >
                      {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </span>
                </label>
              )}
              {msg && (
                <p role="status" className={`rounded-lg px-3 py-2 text-sm ${msg.tone === 'error' ? 'bg-raised text-danger' : 'bg-accent-soft text-head'}`}>
                  {msg.text}
                </p>
              )}
              <button type="submit" disabled={busy} className="btn btn-primary h-11 w-full">
                {busy ? 'Түр хүлээнэ үү…' : mode === 'signin' ? 'Нэвтрэх' : mode === 'signup' ? 'Бүртгүүлэх' : 'Холбоос илгээх'}
              </button>
              {mode === 'forgot' ? (
                <button
                  type="button"
                  className="text-sm text-soft hover:text-head"
                  onClick={() => {
                    setMode('signin');
                    setMsg(null);
                  }}
                >
                  ← Нэвтрэх рүү буцах
                </button>
              ) : (
                <>
                  <div className="flex items-center gap-3 text-xs text-muted">
                    <span className="h-px flex-1 bg-line" />
                    эсвэл
                    <span className="h-px flex-1 bg-line" />
                  </div>
                  <button type="button" onClick={google} disabled={busy} className="btn btn-outline h-11 w-full">
                    Google-ээр үргэлжлүүлэх
                  </button>
                  {mode === 'signup' && <p className="text-xs leading-relaxed text-muted">Бүртгүүлснээр та хувийн мэдээллээ StudyMate-д хадгалахыг зөвшөөрч байна. Бүртгэлээ хүссэн үедээ Тохиргоо → Бүртгэл хэсгээс устгах боломжтой.</p>}
                </>
              )}
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}
