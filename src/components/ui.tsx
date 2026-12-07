'use client';

import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { courseColor, type Course } from '@/lib/types';

/** Энгийн модал/хажуугийн самбар. Esc болон гадна дарахад хаагдана. */
export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  // Esc товчоор хаах (onClose өөрчлөгдөхөд дахин бүртгэхгүй)
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  // Зөвхөн цонх нээгдэх үед НЭГ удаа эхний талбарт курсор байрлуулна
  useEffect(() => {
    if (!open) return;
    bodyRef.current?.querySelector<HTMLElement>('input:not([type=hidden]), select, textarea')?.focus();
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Хаах" className="absolute inset-0 bg-black/55" onClick={onClose} />
      <div className={`relative max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border border-line bg-surface p-5 shadow-[var(--shadow)] sm:rounded-2xl sm:p-6 ${wide ? 'sm:max-w-2xl' : 'sm:max-w-lg'}`}>
        <div className="mb-4 flex items-center">
          <h2 className="section-title mr-auto">{title}</h2>
          <button type="button" aria-label="Хаах" onClick={onClose} className="rounded-lg p-1.5 text-muted hover:text-head">
            <X size={18} />
          </button>
        </div>
        <div ref={bodyRef}>{children}</div>
      </div>
    </div>
  );
}

export function CourseDot({ course, size = 8, square }: { course?: Pick<Course, 'color'> | null; size?: number; square?: boolean }) {
  return <span aria-hidden="true" className="inline-block shrink-0" style={{ width: size, height: size, borderRadius: square ? 3 : 999, background: courseColor(course?.color) }} />;
}

export function Empty({ title, text, action }: { title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
      <div className="font-semibold text-head">{title}</div>
      {text && <p className="max-w-sm text-sm text-muted">{text}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Spinner({ label = 'Ачаалж байна…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-2 py-8 text-sm text-muted">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-line border-t-accent" />
      {label}
    </div>
  );
}

export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center gap-3">
      <div className="mr-auto min-w-[200px]">
        <h1 className="h1">{title}</h1>
        {sub && <div className="text-sm text-muted">{sub}</div>}
      </div>
      {children}
    </div>
  );
}
