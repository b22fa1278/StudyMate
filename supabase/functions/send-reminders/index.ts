// Supabase Edge Function (Deno): хугацаа болсон сануулгыг и-мэйлээр илгээнэ (FR-06).
// pg_cron-оор 5 минут тутам дуудна (README-г үзнэ үү).
// Шаардлагатай secrets: RESEND_API_KEY, REMINDER_FROM (жишээ нь "StudyMate <noreply@studymate.mn>"), APP_URL, CRON_SECRET
import { createClient } from 'npm:@supabase/supabase-js@2';

type Row = {
  id: string;
  user_id: string;
  remind_at: string;
  task: { title: string; due_at: string | null } | null;
  group_task: { title: string; due_at: string | null; groups: { name: string } | null } | null;
};

const fmt = (iso: string | null) =>
  iso
    ? new Intl.DateTimeFormat('mn-MN', { timeZone: 'Asia/Ulaanbaatar', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso))
    : 'хугацаагүй';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

Deno.serve(async (req) => {
  const secret = Deno.env.get('CRON_SECRET');
  if (secret && req.headers.get('x-cron-secret') !== secret) return new Response('forbidden', { status: 403 });

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const resendKey = Deno.env.get('RESEND_API_KEY');
  const from = Deno.env.get('REMINDER_FROM') ?? 'StudyMate <onboarding@resend.dev>';
  const appUrl = Deno.env.get('APP_URL') ?? 'https://studymate.vercel.app';
  if (!resendKey) return new Response('RESEND_API_KEY тохируулаагүй', { status: 500 });
  const now = new Date();

  const { data, error } = await supabase
    .from('reminders')
    .select('id, user_id, remind_at, task:tasks(title, due_at), group_task:group_tasks(title, due_at, groups(name))')
    .eq('emailed', false)
    .lte('remind_at', now.toISOString())
    .gte('remind_at', new Date(now.getTime() - 86_400_000).toISOString()) // 1 өдрөөс хуучныг илгээхгүй
    .limit(500);
  if (error) return new Response(error.message, { status: 500 });

  const rows = (data ?? []) as unknown as Row[];
  const byUser = new Map<string, Row[]>();
  rows.forEach((r) => byUser.set(r.user_id, [...(byUser.get(r.user_id) ?? []), r]));

  let sent = 0;
  for (const [userId, items] of byUser) {
    const { data: u } = await supabase.auth.admin.getUserById(userId);
    const email = u?.user?.email;
    const ok = items.filter((r) => r.task || r.group_task);
    if (email && ok.length && resendKey) {
      const list = ok
        .map((r) => {
          const it = r.task ?? r.group_task!;
          const g = r.group_task?.groups?.name ? ` <span style="color:#6b7280">(${esc(r.group_task.groups.name)})</span>` : '';
          return `<li style="margin:6px 0"><b>${esc(it.title)}</b>${g} — ${fmt(it.due_at)}</li>`;
        })
        .join('');
      const subject = ok.length === 1 ? `Сануулга: ${(ok[0].task ?? ok[0].group_task!).title}` : `StudyMate: ${ok.length} ажлын хугацаа ойртлоо`;
      const html = `<div style="font-family:Inter,Arial,sans-serif;font-size:15px;color:#111827">
        <p>Сайн байна уу,</p><p>Дараах ажлын хугацаа ойртож байна:</p><ul>${list}</ul>
        <p><a href="${appUrl}/today" style="background:#0f766e;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">StudyMate нээх</a></p>
        <p style="color:#6b7280;font-size:12px">Сануулгын тохиргоог Тохиргоо → Сануулга хэсгээс өөрчилнө.</p></div>`;
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, to: email, subject, html }),
      });
      if (!res.ok) {
        console.error('Resend алдаа', userId, await res.text());
        continue; // дараагийн удаа дахин оролдоно
      }
      sent += ok.length;
    }
    await supabase.from('reminders').update({ emailed: true }).in('id', items.map((r) => r.id));
  }

  return Response.json({ checked: rows.length, sent });
});
