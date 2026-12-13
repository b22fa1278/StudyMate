/** 14900 → "₮14,900" */
export const formatMnt = (n: number) => '₮' + Math.round(n).toLocaleString('en-US');

export const ORDER_STATUS: Record<string, { label: string; tone: 'ok' | 'warn' | 'muted' }> = {
  pending: { label: 'Хүлээгдэж буй', tone: 'warn' },
  paid: { label: 'Төлөгдсөн', tone: 'ok' },
  cancelled: { label: 'Цуцлагдсан', tone: 'muted' },
};

export const TEMPLATE_CATEGORIES: { value: string; label: string }[] = [
  { value: 'lecture', label: 'Лекц' },
  { value: 'exam', label: 'Шалгалт' },
  { value: 'planning', label: 'Төлөвлөлт' },
  { value: 'project', label: 'Төсөл' },
  { value: 'study', label: 'Суралцах' },
];
export const categoryLabel = (v: string) => TEMPLATE_CATEGORIES.find((c) => c.value === v)?.label ?? v;
