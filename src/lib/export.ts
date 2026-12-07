'use client';

import { createClient } from './supabase/client';
import { buildICS, downloadText } from './ics';
import type { Course, Slot, Task } from './types';

/** Хэрэглэгчийн бүх ажил, хуваарийг .ics файлаар татна. */
export async function exportCalendar(): Promise<number> {
  const supabase = createClient();
  const [t, s, c] = await Promise.all([
    supabase.from('tasks').select('*').eq('status', 'todo').not('due_at', 'is', null),
    supabase.from('schedule_slots').select('*'),
    supabase.from('courses').select('*'),
  ]);
  const ics = buildICS({ tasks: (t.data ?? []) as Task[], slots: (s.data ?? []) as Slot[], courses: (c.data ?? []) as Course[] });
  downloadText('studymate.ics', ics);
  return (t.data?.length ?? 0) + (s.data?.length ?? 0);
}
