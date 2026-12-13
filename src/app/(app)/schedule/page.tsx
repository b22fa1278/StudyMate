'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Pencil, Plus, Settings2, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { mnError, useCourses } from '@/lib/hooks';
import { isoWeekday, shortTime, WEEKDAYS } from '@/lib/date';
import { coveredPeriods, DEFAULT_PERIODS, nextPeriodAfter, periodsOf, validatePeriods, type Period } from '@/lib/periods';
import { exportCalendar } from '@/lib/export';
import { COURSE_COLORS, courseColor, type Course, type CourseColor, type Slot } from '@/lib/types';
import { useApp } from '@/components/app-context';
import { CourseDot, Empty, Modal, PageHeader } from '@/components/ui';

const KINDS = ['Лекц', 'Семинар', 'Лаб', 'Бусад'];
const COLOR_LABEL: Record<CourseColor, string> = { blue: 'Цэнхэр', green: 'Ногоон', amber: 'Шар', violet: 'Нил ягаан', red: 'Улаан', cyan: 'Цайвар цэнхэр', pink: 'Ягаан', slate: 'Саарал' };

type SlotDraft = { id?: string; course_id: string; weekday: number; start: string; end: string; kind: string };
type CourseDraft = { id?: string; name: string; teacher: string; room: string; color: CourseColor };

export default function SchedulePage() {
  const supabase = createClient();
  const { user, profile, setProfile, toast } = useApp();
  const periods = useMemo(() => periodsOf(profile), [profile]);
  const [periodForm, setPeriodForm] = useState<Period[] | null>(null);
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
  // Хичээл дараалсан хэд хэдэн цаг үргэлжилбэл эхний мөрөнд үндсэн, дараагийн мөрүүдэд «үргэлжлэл» болж харагдана
  const grid = useMemo(() => {
    const g: Record<string, { slot: Slot; cont: boolean; span: number }[]> = {};
    slots.forEach((s) => {
      const rows = coveredPeriods(periods, s.start_time, s.end_time);
      rows.forEach((pi, i) => (g[`${s.weekday}-${pi}`] ||= []).push({ slot: s, cont: i > 0, span: rows.length }));
    });
    return g;
  }, [slots, periods]);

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
    const p = periods[Math.min(pi, periods.length - 1)];
    setSlotForm({ course_id: courses[0].id, weekday, start: p.start, end: p.end, kind: 'Лекц' });
  };

  // Цаг сонгох: нэг цаг дарвал тэр цаг; хажуугийн цагийг дарвал дараалсан 2 (3…) цаг болж сунана
  function pickPeriod(i: number) {
    if (!slotForm) return;
    const sel = periods.map((_, k) => k).filter((k) => periods[k].start >= slotForm.start && periods[k].end <= slotForm.end);
    const a = sel[0];
    const b = sel[sel.length - 1];
    let from = i;
    let to = i;
    if (sel.length && i === b + 1) [from, to] = [a, i];
    else if (sel.length && i === a - 1) [from, to] = [i, b];
    setSlotForm({ ...slotForm, start: periods[from].start, end: periods[to].end });
  }

  async function savePeriods(e: React.FormEvent) {
    e.preventDefault();
    if (!periodForm) return;
    const err = validatePeriods(periodForm);
    if (err) return toast(err, 'error');
    const list = [...periodForm].sort((a, b) => a.start.localeCompare(b.start));
    const isDefault = JSON.stringify(list) === JSON.stringify(DEFAULT_PERIODS);
    const value = isDefault ? null : list;
    const { error } = await supabase.from('profiles').update({ class_periods: value }).eq('id', user.id);
    if (error) return toast(mnError(error), 'error');
    setProfile({ ...profile, class_periods: value });
    setPeriodForm(null);
    toast('Хичээлийн цагууд хадгалагдлаа');
  }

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
        <button type="button" className="btn btn-outline" onClick={() => setPeriodForm(periods.map(({ start, end }) => ({ start, end })))}>
          <Settings2 size={15} /> Цагийн хуваарь тохируулах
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
            {periods.map((p, pi) => (
              <div key={p.label} className="grid gap-1.5 border-t border-line2 py-1.5" style={{ gridTemplateColumns: `76px repeat(${days.length}, minmax(0, 1fr))` }}>
                <span className="pt-1 text-xs tabular-nums text-muted">
                  <span className="block font-semibold text-soft">{p.label}</span>
                  {p.start} – {p.end}
                </span>
                {days.map((d) => {
                  const cell = grid[`${d}-${pi}`] ?? [];
                  return (
                    <div key={d} className="flex min-h-[66px] flex-col gap-1 rounded-[10px]" style={d === today ? { background: 'color-mix(in srgb, var(--accent) 6%, transparent)' } : undefined}>
                      {cell.map(({ slot: s, cont, span }) => {
                        const c = byId(s.course_id);
                        if (cont)
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => setSlotForm({ id: s.id, course_id: s.course_id, weekday: s.weekday, start: shortTime(s.start_time), end: shortTime(s.end_time), kind: s.kind })}
                              className="flex-1 rounded-[10px] px-2.5 py-2 text-left text-xs text-muted"
                              style={{ background: `color-mix(in srgb, ${courseColor(c?.color)} 9%, transparent)`, boxShadow: `inset 3px 0 0 ${courseColor(c?.color)}` }}
                            >
                              ↑ {c?.name ?? 'Хичээл'} үргэлжилнэ
                            </button>
                          );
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
                              {span > 1 ? ` · ${span} цаг` : ''}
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
                {periods.map((p, i) => {
                  const on = p.start >= slotForm.start && p.end <= slotForm.end;
                  return (
                    <button key={p.label} type="button" aria-pressed={on} onClick={() => pickPeriod(i)} className={`chip ${on ? 'chip-on' : 'chip-off'}`}>
                      {p.label} · {p.start}
                    </button>
                  );
                })}
              </div>
              <span className="text-xs text-muted">Дараалсан 2 цаг үргэлжилдэг бол хажуугийн цагийг нэмж дарна. Цагууд таарахгүй бол дээрх «Цагийн хуваарь тохируулах»-аар өөрчилнө.</span>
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

      <Modal open={!!periodForm} onClose={() => setPeriodForm(null)} title="Цагийн хуваарь тохируулах">
        {periodForm && (
          <form onSubmit={savePeriods} className="flex flex-col gap-3">
            <p className="text-sm text-muted">Сургуулийнхаа хичээлийн цагуудыг оруулна. Энэ нь хуваарийн хүснэгтийн мөрүүд болон хичээл нэмэх үеийн сонголтууд болно.</p>
            {periodForm.map((p, i) => (
              <div key={i} className="flex items-end gap-2">
                <span className="w-16 pb-2.5 text-sm font-semibold text-soft">{i + 1}-р цаг</span>
                <label className="label flex-1">
                  Эхлэх
                  <input className="input" type="time" value={p.start} required onChange={(e) => setPeriodForm(periodForm.map((x, k) => (k === i ? { ...x, start: e.target.value } : x)))} />
                </label>
                <label className="label flex-1">
                  Дуусах
                  <input className="input" type="time" value={p.end} required onChange={(e) => setPeriodForm(periodForm.map((x, k) => (k === i ? { ...x, end: e.target.value } : x)))} />
                </label>
                <button type="button" aria-label={`${i + 1}-р цагийг устгах`} className="btn-icon text-danger" disabled={periodForm.length <= 1} onClick={() => setPeriodForm(periodForm.filter((_, k) => k !== i))}>
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-outline" disabled={periodForm.length >= 12} onClick={() => setPeriodForm([...periodForm, nextPeriodAfter(periodForm[periodForm.length - 1])])}>
                <Plus size={15} /> Цаг нэмэх
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setPeriodForm(DEFAULT_PERIODS.map((p) => ({ ...p })))}>
                Анхны утга руу
              </button>
            </div>
            <p className="text-xs text-muted">Одоо байгаа хичээлүүд хэвээр үлдэнэ — хүснэгтэд эхлэх цагтаа хамгийн ойр мөрөнд харагдана.</p>
            <button type="submit" className="btn btn-primary">
              Хадгалах
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
}
