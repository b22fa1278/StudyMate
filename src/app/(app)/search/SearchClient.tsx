'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { FileText, Search } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useCourses } from '@/lib/hooks';
import { blocksPreview } from '@/lib/blocks';
import { dueLabel, formatDateTime } from '@/lib/date';
import type { Note, Task } from '@/lib/types';
import { CourseDot, Empty, PageHeader, Spinner } from '@/components/ui';

/** Ажил, тэмдэглэл дундаас хайх */
export default function SearchClient({ q }: { q: string }) {
  const supabase = createClient();
  const router = useRouter();
  const { byId } = useCourses();
  const [term, setTerm] = useState(q);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setTerm(q);
    const s = q.trim();
    if (!s) {
      setTasks([]);
      setNotes([]);
      return;
    }
    setLoading(true);
    // PostgREST шүүлтүүрт таслал, хаалт ашиглагддаг тул тэдгээрийг арилгана
    const safe = s.replace(/[%,()*\\]/g, ' ');
    const like = `%${safe}%`;
    Promise.all([
      supabase.from('tasks').select('*').or(`title.ilike.${like},description.ilike.${like}`).order('due_at', { ascending: true, nullsFirst: false }).limit(50),
      // тэмдэглэлийн блокуудыг (jsonb) клиент талд шүүнэ
      supabase.from('notes').select('*').order('updated_at', { ascending: false }).limit(500),
    ]).then(([t, n]) => {
      const low = s.toLowerCase();
      setTasks((t.data ?? []) as Task[]);
      setNotes(((n.data ?? []) as Note[]).filter((x) => x.title.toLowerCase().includes(low) || (x.blocks ?? []).some((b) => b.text.toLowerCase().includes(low))).slice(0, 50));
      setLoading(false);
    });
  }, [q, supabase]);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Хайлт" />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          router.push(`/search?q=${encodeURIComponent(term.trim())}`);
        }}
        className="relative mb-6"
        role="search"
      >
        <label className="sr-only" htmlFor="sq">
          Хайх үг
        </label>
        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input id="sq" className="input h-12 pl-11 text-base" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Ажил, тэмдэглэл хайх…" autoFocus />
      </form>

      {!q.trim() ? (
        <Empty title="Юу хайх вэ?" text="Ажлын нэр, тайлбар эсвэл тэмдэглэлийн доторх үгээр хайна." />
      ) : loading ? (
        <Spinner label="Хайж байна…" />
      ) : tasks.length + notes.length === 0 ? (
        <Empty title={`«${q}» олдсонгүй`} text="Өөр үгээр хайж үзээрэй." />
      ) : (
        <div className="flex flex-col gap-6">
          {tasks.length > 0 && (
            <section className="card px-5 py-4" aria-labelledby="sr-t">
              <h2 id="sr-t" className="section-title mb-1">
                Ажил <span className="font-normal text-muted">· {tasks.length}</span>
              </h2>
              {tasks.map((t) => (
                <Link key={t.id} href="/tasks" className="flex items-center gap-3 border-t border-line2 py-3 first:border-0">
                  <CourseDot course={byId(t.course_id)} size={8} />
                  <span className={`min-w-0 flex-1 truncate text-sm font-semibold ${t.status === 'done' ? 'text-muted line-through' : 'text-head'}`}>{t.title}</span>
                  <span className="text-xs text-muted">{t.status === 'done' ? 'Дууссан' : dueLabel(t.due_at).text}</span>
                </Link>
              ))}
            </section>
          )}
          {notes.length > 0 && (
            <section className="card px-5 py-4" aria-labelledby="sr-n">
              <h2 id="sr-n" className="section-title mb-1">
                Тэмдэглэл <span className="font-normal text-muted">· {notes.length}</span>
              </h2>
              {notes.map((n) => (
                <Link key={n.id} href={`/notes/${n.id}`} className="flex items-start gap-3 border-t border-line2 py-3 first:border-0">
                  <FileText size={15} className="mt-0.5 text-muted" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-head">{n.title}</span>
                    <span className="block truncate text-xs text-muted">{blocksPreview(n.blocks, 120) || formatDateTime(n.updated_at)}</span>
                  </span>
                </Link>
              ))}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
