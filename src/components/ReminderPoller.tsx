'use client';

import { useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { dueLabel } from '@/lib/date';

type Row = {
  id: string;
  remind_at: string;
  task: { title: string; due_at: string | null } | null;
  group_task: { title: string; due_at: string | null } | null;
};

/**
 * Хугацаа болсон сануулгыг минут тутам шалгаж, хөтөч/утасны мэдэгдэл үзүүлнэ (FR-06).
 * И-мэйл сануулгыг Supabase Edge Function (send-reminders) тусдаа илгээнэ.
 */
export default function ReminderPoller({ onReminder }: { onReminder: (text: string) => void }) {
  useEffect(() => {
    const supabase = createClient();
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => undefined);

    let stopped = false;
    async function tick() {
      const now = new Date();
      const { data } = await supabase
        .from('reminders')
        .select('id, remind_at, task:tasks(title, due_at), group_task:group_tasks(title, due_at)')
        .eq('notified_app', false)
        .lte('remind_at', now.toISOString())
        .order('remind_at')
        .limit(10);
      const rows = (data ?? []) as unknown as Row[];
      if (stopped || rows.length === 0) return;
      for (const r of rows) {
        // Нэг өдрөөс өмнөх (апп хаалттай байх үед өнгөрсөн) сануулгыг дуугүй тэмдэглэнэ
        if (now.getTime() - new Date(r.remind_at).getTime() > 86_400_000) continue;
        const item = r.task ?? r.group_task;
        if (!item) continue;
        const body = `${item.title} — ${dueLabel(item.due_at).text}`;
        onReminder(`Сануулга: ${body}`);
        await notify('StudyMate сануулга', body, r.id);
      }
      await supabase.from('reminders').update({ notified_app: true }).in('id', rows.map((r) => r.id));
    }
    void tick();
    const timer = setInterval(tick, 60_000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [onReminder]);

  return null;
}

export async function notify(title: string, body: string, tag?: string) {
  if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    if (reg) await reg.showNotification(title, { body, tag, icon: '/icon.svg', badge: '/icon.svg' });
    else new Notification(title, { body, tag, icon: '/icon.svg' });
  } catch {
    /* зарим хөтөч мэдэгдэл дэмжихгүй */
  }
}
