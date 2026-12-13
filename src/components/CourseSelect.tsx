'use client';

import type { Course } from '@/lib/types';

/**
 * Хичээл сонгох жагсаалт.
 * Хичээл нэмээгүй бол «Одоогоор сонгоогүй байна», нэмсэн бол хичээлүүд + төгсгөлд «Хичээлгүй».
 * Шинэ зүйл үүсгэхэд анхны утгыг firstCourseId()-аар өгнө (хамгийн эхний хичээл).
 */
export default function CourseSelect({ value, onChange, courses, id }: { value: string; onChange: (id: string) => void; courses: Course[]; id?: string }) {
  return (
    <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      {courses.length === 0 && <option value="">Одоогоор сонгоогүй байна</option>}
      {courses.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
      {courses.length > 0 && <option value="">Хичээлгүй</option>}
    </select>
  );
}

export const firstCourseId = (courses: Course[]) => courses[0]?.id ?? '';
