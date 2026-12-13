'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { KeyRound } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

/** И-мэйлээр ирсэн сэргээх холбоосоор нэвтэрсний дараа шинэ нууц үг тохируулна. */
export default function ResetForm() {
  const supabase = createClient();
  const router = useRouter();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 8) return setMsg({ tone: 'error', text: 'Нууц үг дор хаяж 8 тэмдэгт байна.' });
    if (!/[A-Za-zА-Яа-яӨөҮүЁё]/.test(pw) || !/\d/.test(pw)) return setMsg({ tone: 'error', text: 'Нууц үгэнд үсэг болон тоо хоёулаа орсон байна.' });
    if (pw !== pw2) return setMsg({ tone: 'error', text: 'Хоёр нууц үг таарахгүй байна.' });
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return setMsg({ tone: 'error', text: /different from the old/i.test(error.message) ? 'Шинэ нууц үг хуучнаасаа өөр байх ёстой.' : error.message });
    setMsg({ tone: 'ok', text: 'Нууц үг шинэчлэгдлээ. Апп руу шилжиж байна…' });
    setTimeout(() => router.replace('/today'), 1200);
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <form onSubmit={submit} className="card flex w-full max-w-[400px] flex-col gap-4 p-6 sm:p-7">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-accent-soft text-accent">
          <KeyRound size={20} aria-hidden="true" />
        </span>
        <div>
          <h1 className="font-display text-xl font-bold text-head">Шинэ нууц үг</h1>
          <p className="text-sm text-muted">8-аас дээш тэмдэгт, үсэг болон тоо агуулсан байна.</p>
        </div>
        <label className="label">
          Шинэ нууц үг
          <input className="input" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" required />
        </label>
        <label className="label">
          Дахин оруулах
          <input className="input" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" required />
        </label>
        {msg && (
          <p role="status" className={`rounded-lg px-3 py-2 text-sm ${msg.tone === 'error' ? 'bg-raised text-danger' : 'bg-accent-soft text-head'}`}>
            {msg.text}
          </p>
        )}
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Хадгалж байна…' : 'Хадгалах'}
        </button>
      </form>
    </main>
  );
}
