'use client';

import { useCallback, useEffect, useState } from 'react';
import { createClient } from './supabase/client';
import type { Course } from './types';

/** Хэрэглэгчийн хичээлүүд (олон хуудсанд хэрэглэгдэнэ). */
export function useCourses() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    const { data } = await createClient().from('courses').select('*').order('created_at');
    setCourses((data ?? []) as Course[]);
    setLoading(false);
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);
  const byId = useCallback((id: string | null | undefined) => courses.find((c) => c.id === id) ?? null, [courses]);
  return { courses, loading, reload, byId };
}

/** Supabase-ийн алдааг монголоор */
export function mnError(e: { message?: string } | null | undefined): string {
  const m = e?.message ?? '';
  if (!m) return 'Алдаа гарлаа. Дахин оролдоно уу.';
  if (/row-level security|permission denied/i.test(m)) return 'Энэ үйлдлийг хийх эрх алга.';
  if (/network|fetch/i.test(m)) return 'Интернэт холболтоо шалгана уу.';
  return m;
}
