'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Pencil, Plus } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { mnError, useCourses } from '@/lib/hooks';
import { CLASS_PERIODS, isoWeekday, shortTime, timeToHours, WEEKDAYS } from '@/lib/date';
import { exportCalendar } from '@/lib/export';
import { COURSE_COLORS, courseColor, type Course, type CourseColor, type Slot } from '@/lib/types';
import { useApp } from '@/components/app-context';
import { CourseDot, Empty, Modal, PageHeader } from '@/components/ui';

const KINDS = ['Лекц', 'Семинар', 'Лаб', 'Бусад'];
const COLOR_LABEL: Record<CourseColor, string> = { blue: 'Цэнхэр', green: 'Ногоон', amber: 'Шар', violet: 'Нил ягаан', red: 'Улаан', cyan: 'Цайвар цэнхэр', pink: 'Ягаан', slate: 'Саарал' };

type SlotDraft = { id?: string; course_id: string; weekday: number; start: string; end: string; kind: string };
type CourseDraft = { id?: string; name: string; teacher: string; room: string; color: CourseColor };

/** Хамгийн ойр цагийн мөрийг олох (сургуулийн цаг өөр байж болно) */
const periodIndex = (t: string) => {
  const h = timeToHours(t);
  let best = 0;
  CLASS_PERIODS.forEach((p, i) => {
    if (Math.abs(timeToHours(p.start) - h) < Math.abs(timeToHours(CLASS_PERIODS[best].start) - h)) best = i;
  });
  return best;
};

export default function SchedulePage() {
  const supabase = createClient();
  const { toast } = useApp();
  const { courses, reload: reloadCourses, byId } = useCourses();
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotForm, setSlotForm] = useState<SlotDraft | null>(null);
  const [courseForm, setCourseForm] = useState<CourseDraft | null>(null);
  const [busy, setBusy] = useState(false);

  const loadSlots = useCallback(async () => {
    const { data } = await supabase.from('schedule_slots').select('*').order('start_time');
    setSlots((data ?? []) as Slot[]);
  }, [supabase]);
  useEffect(() => {
    void loadSlots();
  }, [loadSlots]);

  const showSunday = slots.some((s) => s.weekday === 7);
  const days = showSunday ? [1, 2, 3, 4, 5, 6, 7] : [1, 2, 3, 4, 5, 6];
  const today = isoWeekday(new Date());
  const grid = useMemo(() => {
    const g: Record<string, Slot[]> = {};
    slots.forEach((s) => {
      const k = `${s.weekday}-${periodIndex(s.start_time)}`;
      (g[k] ||= []).push(s);
    });
    return g;
  }, [slots]);

  async function saveCourse(e: React.FormEvent) {
    e.preventDefault();
    if (!courseForm) return;
    setBusy(true);
    const row = { name: courseForm.name.trim(), teacher: courseForm.teacher.trim() || null, room: courseForm.room.trim() || null, color: courseForm.color };
    const { error } = courseForm.id ? await supabase.from('courses').update(row).eq('id', courseForm.id) : await supabase.from('courses').insert(row);
    setBusy(false);
    if (error) return toast(mnError(error), 'error');
    setCourseForm(null);
    void reloadCourses();
    toast(courseForm.id ? 'Хичээл шинэчлэгдлээ' : 'Хичээл нэмэгдлээ');
  }

  async function deleteCourse() {
    if (!courseForm?.id || !window.confirm(`«${courseForm.name}» хичээл болон түүний хуваарийг устгах уу? Ажлууд хэвээр үлдэнэ.`)) return;
    const { error } = await supabase.from('courses').delete().eq('id', courseForm.id);
    if (error) return toast(mnError(error), 'error');
    setCourseForm(null);
    void reloadCourses();
    void loadSlots();
  }

  async function saveSlot(e: React.FormEvent) {
    e.preventDefault();
    if (!slotForm) return;
    if (slotForm.end <= slotForm.start) return toast('Дуусах цаг эхлэх цагаас хойш байх ёстой', 'error');
    setBusy(true);
    const row = { course_id: slotForm.course_id, weekday: slotForm.weekday, start_time: slotForm.start, end_time: slotForm.end, kind: slotForm.kind };
    const { error } = slotForm.id ? await supabase.from('schedule_slots').update(row).eq('id', slotForm.id) : await supabase.from('schedule_slots').insert(row);
    setBusy(false);
    if (error) return toast(mnError(error), 'error');
    setSlotForm(null);
    void loadSlots();
  }

  async function deleteSlot() {
    if (!slotForm?.id) return;
    const { error } = await supabase.from('schedule_slots').delete().eq('id', slotForm.id);
    if (error) return toast(mnError(error), 'error');
    setSlotForm(null);
    void loadSlots();
  }

  const newSlot = (weekday = today > 6 ? 1 : today, pi = 0) => {
    if (!courses.length) {
      toast('Эхлээд хичээлээ нэмнэ үү', 'error');
      setCourseForm({ name: '', teacher: '', room: '', color: 'blue' });
      return;
    }
    setSlotForm({ course_id: courses[0].id, weekday, start: CLASS_PERIODS[pi].start, end: CLASS_PERIODS[pi].end, kind: 'Лекц' });
  };

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader title="Хичээлийн хуваарь" sub="Долоо хоног бүр давтагдана · хичээл эхлэхээс өмнө сануулга ирнэ">
        <button
          type="button"
          className="btn btn-outline"
          onClick={async () => {
            const n = await exportCalendar();
            toast(`${n} үйл явдлыг .ics файлаар татлаа. Google Calendar → Тохиргоо → Импорт хэсгээс оруулна.`);
          }}
        >
          <Download size={15} /> Google Calendar руу экспортлох
        </button>
        <button type="button" className="btn btn-primary" onClick={() => newSlot()}>
          <Plus size={16} /> Хичээлийн цаг
        </button>
      </PageHeader>

      <div className="flex flex-wrap items-start gap-6">
        <section aria-labelledby="sc-courses" className="card min-w-0 flex-[1_1_240px] px-5 pb-3 pt-5">
          <div className="mb-2 flex items-center">
            <h2 id="sc-courses" className="section-title mr-auto">
              Миний хичээлүүд
            </h2>
            <button type="button" aria-label="Хичээл нэмэх" className="btn-icon h-8 w-8 bg-chip" onClick={() => setCourseForm({ name: '', teacher: '', room: '', color: COURSE_COLORS[courses.length % COURSE_COLORS.length] })}>
              <Plus size={16} />
            </button>
          </div>
          {courses.length === 0 && <Empty title="Хичээл алга" text="Энэ улиралд үзэж буй хичээлүүдээ нэмээрэй." />}
          {courses.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCourseForm({ id: c.id, name: c.name, teacher: c.teacher ?? '', room: c.room ?? '', color: c.color })}
              className="group flex w-full items-start gap-3 border-t border-line2 py-2.5 text-left"
            >
              <CourseDot course={c} size={10} square />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-head">{c.name}</span>
                <span className="block text-xs text-muted">{[c.teacher, c.room].filter(Boolean).join(' · ') || '—'}</span>
              </span>
              <span className="text-xs text-muted">{slots.filter((s) => s.course_id === c.id).length} цаг/7 хоног</span>
              <Pencil size={13} className="mt-1 text-muted opacity-0 group-hover:opacity-100" aria-hidden="true" />
            </button>
          ))}
        </section>

        <section aria-label="7 хоногийн хуваарь" className="card min-w-0 flex-[4_1_600px] overflow-x-auto px-3.5 pb-3.5 pt-2.5">
          <div className="min-w-[680px]">
            <div className="grid gap-1.5 py-2" style={{ gridTemplateColumns: `76px repeat(${days.length}, minmax(0, 1fr))` }}>
              <span />
              {days.map((d) => (
                <span key={d} className={`rounded-lg py-1.5 text-center text-[13px] font-semibold ${d === today ? 'bg-accent-soft font-bold text-head' : 'text-soft'}`}>
                  {WEEKDAYS[d - 1]}
                </span>
              ))}
            </div>
            {CLASS_PERIODS.map((p, pi) => (
              <div key={p.label} className="grid gap-1.5 border-t border-line2 py-1.5" style={{ gridTemplateColumns: `76px repeat(${days.length}, minmax(0, 1fr))` }}>
                <span className="pt-1 text-xs tabular-nums text-muted">
                  <span className="block font-semibold text-soft">{p.label}</span>
                  {p.start} – {p.end}
                </span>
                {days.map((d) => {
                  const cell = grid[`${d}-${pi}`] ?? [];
                  return (
                    <div key={d} className="flex min-h-[66px] flex-col gap-1 rounded-[10px]" style={d === today ? { background: 'color-mix(in srgb, var(--accent) 6%, transparent)' } : undefined}>
                      {cell.map((s) => {
                        const c = byId(s.course_id);
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => setSlotForm({ id: s.id, course_id: s.course_id, weekday: s.weekday, start: shortTime(s.start_time), end: shortTime(s.end_time), kind: s.kind })}
                            className="flex-1 rounded-[10px] px-2.5 py-2 text-left"
                            style={{ background: `color-mix(in srgb, ${courseColor(c?.color)} 16%, transparent)`, boxShadow: `inset 3px 0 0 ${courseColor(c?.color)}` }}
                          >
                            <span className="block text-[13px] font-semibold text-head">{c?.name ?? 'Хичээл'}</span>
                            <span className="block text-xs text-soft">
                              {s.kind}
                              {c?.room ? ` · ${c.room}` : ''}
                              {shortTime(s.start_time) !== p.start ? ` · ${shortTime(s.start_time)}` : ''}
                            </span>
                          </button>
                        );
                      })}
                      {cell.length === 0 && (
                        <button type="button" aria-label={`${WEEKDAYS[d - 1]}, ${p.label} — хичээл нэмэх`} onClick={() => newSlot(d, pi)} className="flex-1 rounded-[10px] text-muted opacity-0 transition hover:bg-raised hover:opacity-100 focus:opacity-100">
                          +
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </section>
      </div>
      <p className="mt-4 text-[13px] text-muted">Хоосон нүдэн дээр дарж хичээлийн цаг нэмнэ. Цагуудыг сургуулийнхаа хуваариар чөлөөтэй тохируулж болно.</p>

      <Modal open={!!courseForm} onClose={() => setCourseForm(null)} title={courseForm?.id ? 'Хичээл засах' : 'Хичээл нэмэх'}>
        {courseForm && (
          <form onSubmit={saveCourse} className="flex flex-col gap-4">
            <label className="label">
              Хичээлийн нэр
              <input className="input" value={courseForm.name} onChange={(e) => setCourseForm({ ...courseForm, name: e.target.value })} required maxLength={100} placeholder="Жишээ нь: Маркетинг" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="label">
                Багш
                <input className="input" value={courseForm.teacher} onChange={(e) => setCourseForm({ ...courseForm, teacher: e.target.value })} />
              </label>
              <label className="label">
                Өрөө
                <input className="input" value={courseForm.room} onChange={(e) => setCourseForm({ ...courseForm, room: e.target.value })} placeholder="3-301" />
              </label>
            </div>
            <div className="label">
              Өнгө
              <div className="flex flex-wrap gap-2.5" role="group" aria-label="Хичээлийн өнгө">
                {COURSE_COLORS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    aria-label={COLOR_LABEL[col]}
                    aria-pressed={courseForm.color === col}
                    onClick={() => setCourseForm({ ...courseForm, color: col })}
                    className="h-7 w-7 rounded-full"
                    style={{ background: courseColor(col), boxShadow: courseForm.color === col ? `0 0 0 2px var(--surface), 0 0 0 4px ${courseColor(col)}` : 'none' }}
                  />
                ))}
              </div>
            </div>
            <div className="mt-1 flex gap-2.5">
              <button type="submit" disabled={busy} className="btn btn-primary flex-1">
                Хадгалах
              </button>
              {courseForm.id && (
                <button type="button" className="btn btn-danger" onClick={deleteCourse}>
                  Устгах
                </button>
              )}
            </div>
          </form>
        )}
      </Modal>

      <Modal open={!!slotForm} onClose={() => setSlotForm(null)} title={slotForm?.id ? 'Хичээлийн цаг засах' : 'Хичээлийн цаг нэмэх'}>
        {slotForm && (
          <form onSubmit={saveSlot} className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3">
              <label className="label">
                Хичээл
                <select className="input" value={slotForm.course_id} onChange={(e) => setSlotForm({ ...slotForm, course_id: e.target.value })}>
                  {courses.map((c: Course) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="label">
                Төрөл
                <select className="input" value={slotForm.kind} onChange={(e) => setSlotForm({ ...slotForm, kind: e.target.value })}>
                  {KINDS.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="label">
              Гараг
              <select className="input" value={slotForm.weekday} onChange={(e) => setSlotForm({ ...slotForm, weekday: Number(e.target.value) })}>
                {WEEKDAYS.map((w, i) => (
                  <option key={w} value={i + 1}>
                    {w}
                  </option>
                ))}
              </select>
            </label>
            <div className="label">
              Цаг
              <div className="flex flex-wrap gap-1.5">
                {CLASS_PERIODS.map((p) => {
                  const on = slotForm.start === p.start && slotForm.end === p.end;
                  return (
                    <button key={p.label} type="button" aria-pressed={on} onClick={() => setSlotForm({ ...slotForm, start: p.start, end: p.end })} className={`chip ${on ? 'chip-on' : 'chip-off'}`}>
                      {p.label} · {p.start}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="label">
                Эхлэх
                <input className="input" type="time" value={slotForm.start} onChange={(e) => setSlotForm({ ...slotForm, start: e.target.value })} required />
              </label>
              <label className="label">
                Дуусах
                <input className="input" type="time" value={slotForm.end} onChange={(e) => setSlotForm({ ...slotForm, end: e.target.value })} required />
              </label>
            </div>
            <div className="mt-1 flex gap-2.5">
              <button type="submit" disabled={busy} className="btn btn-primary flex-1">
                Хадгалах
              </button>
              {slotForm.id && (
                <button type="button" className="btn btn-danger" onClick={deleteSlot}>
                  Устгах
                </button>
              )}
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
