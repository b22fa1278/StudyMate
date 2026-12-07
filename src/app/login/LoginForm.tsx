'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

const ERRORS: Record<string, string> = {
  'Invalid login credentials': 'И-мэйл эсвэл нууц үг буруу байна.',
  'User already registered': 'Энэ и-мэйлээр бүртгэл үүссэн байна. Нэвтэрнэ үү.',
  'Email not confirmed': 'И-мэйлээ баталгаажуулна уу. Танд ирсэн захидлыг шалгаарай.',
  'Password should be at least 6 characters.': 'Нууц үг дор хаяж 6 тэмдэгт байна.',
};
const mn = (msg: string) => ERRORS[msg] ?? msg;

export default function LoginForm({ next, error }: { next: string; error?: string }) {
  const router = useRouter();
  const supabase = createClient();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'error' | 'ok'; text: string } | null>(
    error ? { tone: 'error', text: 'Нэвтрэхэд алдаа гарлаа. Дахин оролдоно уу.' } : null,
  );
  const safeNext = next.startsWith('/') && !next.startsWith('//') ? next : '/today';

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    if (mode === 'signin') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMsg({ tone: 'error', text: mn(error.message) });
      else {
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
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-[400px]">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent font-display text-lg font-extrabold text-on-accent">S</div>
          <div>
            <div className="font-display text-xl font-bold text-head">StudyMate</div>
            <div className="text-sm text-muted">Хуваарь, ажил, сануулга — нэг дор</div>
          </div>
        </div>

        <div className="card p-6 sm:p-7">
          <div className="seg mb-6 w-full" role="tablist" aria-label="Нэвтрэх эсвэл бүртгүүлэх">
            <button type="button" role="tab" aria-selected={mode === 'signin'} onClick={() => setMode('signin')} className={`seg-btn flex-1 ${mode === 'signin' ? 'seg-on' : ''}`}>
              Нэвтрэх
            </button>
            <button type="button" role="tab" aria-selected={mode === 'signup'} onClick={() => setMode('signup')} className={`seg-btn flex-1 ${mode === 'signup' ? 'seg-on' : ''}`}>
              Бүртгүүлэх
            </button>
          </div>

          <button type="button" onClick={google} disabled={busy} className="btn btn-outline w-full">
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
              <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
              <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
              <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
            </svg>
            Google-ээр {mode === 'signin' ? 'нэвтрэх' : 'бүртгүүлэх'}
          </button>

          <div className="my-5 flex items-center gap-3 text-xs text-muted">
            <span className="h-px flex-1 bg-line" />
            эсвэл и-мэйлээр
            <span className="h-px flex-1 bg-line" />
          </div>

          <form onSubmit={submit} className="flex flex-col gap-4">
            {mode === 'signup' && (
              <label className="label">
                Нэр
                <input className="input" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" placeholder="Жишээ нь: Номин" />
              </label>
            )}
            <label className="label">
              И-мэйл
              <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            </label>
            <label className="label">
              Нууц үг
              <input
                className="input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              />
            </label>
            {mode === 'signup' && (
              <p className="text-xs leading-relaxed text-muted">
                Бүртгүүлснээр та хувийн мэдээллээ StudyMate-д хадгалахыг зөвшөөрч байна. Бүртгэлээ хүссэн үедээ Тохиргоо → Бүртгэл хэсгээс устгах боломжтой.
              </p>
            )}
            {msg && (
              <p role="status" className={`rounded-lg px-3 py-2 text-sm ${msg.tone === 'error' ? 'bg-[color:var(--raised)] text-danger' : 'bg-accent-soft text-head'}`}>
                {msg.text}
              </p>
            )}
            <button type="submit" disabled={busy} className="btn btn-primary mt-1 w-full">
              {busy ? 'Түр хүлээнэ үү…' : mode === 'signin' ? 'Нэвтрэх' : 'Бүртгүүлэх'}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
