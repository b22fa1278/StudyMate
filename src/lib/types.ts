export type Profile = {
  id: string;
  full_name: string | null;
  school: string | null;
  major: string | null;
  role: 'student' | 'admin';
  plan: 'free' | 'premium';
  suspended: boolean;
  default_reminders: number[];
  theme_mode: ThemeMode;
  accent: Accent;
  text_size: TextSize;
  last_seen_at: string | null;
  created_at: string;
  avatar_url: string | null;
  premium_until: string | null;
  /** Хэрэглэгчийн хичээлийн цагууд; null бол анхдагч */
  class_periods: { start: string; end: string }[] | null;
};

export type Course = {
  id: string;
  user_id: string;
  name: string;
  teacher: string | null;
  room: string | null;
  color: CourseColor;
  created_at: string;
};

export type Slot = {
  id: string;
  user_id: string;
  course_id: string;
  weekday: number; // 1 = Даваа ... 7 = Ням
  start_time: string; // "09:40:00"
  end_time: string;
  kind: string;
};

export type TaskKind = 'assignment' | 'exam' | 'personal';

export type Task = {
  id: string;
  user_id: string;
  course_id: string | null;
  title: string;
  description: string | null;
  kind: TaskKind;
  priority: 1 | 2 | 3;
  due_at: string | null;
  status: 'todo' | 'done';
  completed_at: string | null;
  reminder_offsets: number[];
  created_at: string;
};

export type BlockType = 'p' | 'h1' | 'h2' | 'bullet' | 'todo' | 'quote';
export type Block = { id: string; type: BlockType; text: string; checked?: boolean };

export type Note = {
  id: string;
  user_id: string;
  course_id: string | null;
  group_id: string | null;
  title: string;
  blocks: Block[];
  created_at: string;
  updated_at: string;
};

export type Group = {
  id: string;
  name: string;
  invite_code: string;
  leader_id: string;
  created_at: string;
};

export type GroupTaskStatus = 'todo' | 'doing' | 'done';

export type GroupTask = {
  id: string;
  group_id: string;
  title: string;
  description: string | null;
  assignee_id: string | null;
  due_at: string | null;
  status: GroupTaskStatus;
  created_by: string | null;
  created_at: string;
  completed_at: string | null;
};

export type Member = { user_id: string; joined_at: string; full_name: string };

export type FocusSession = {
  id: string;
  user_id: string;
  course_id: string | null;
  started_at: string;
  duration_min: number;
};

export type Feedback = {
  id: string;
  user_id: string | null;
  message: string;
  status: 'new' | 'reviewing' | 'resolved';
  created_at: string;
};

export type Announcement = { id: string; message: string; active: boolean; created_at: string };

export type NoteTemplate = {
  id: string;
  name: string;
  blocks: Block[];
  created_at: string;
  category: string;
  description: string | null;
  is_premium: boolean;
  cover_url: string | null;
  uses: number;
};

/** Каталогийн мөр (search_templates RPC) — агуулгагүй */
export type TemplateCard = Omit<NoteTemplate, 'blocks'> & { block_count: number; total_count: number };

export type Plan = { id: string; name: string; description: string | null; price: number; duration_days: number; active: boolean; sort: number };

export type OrderStatus = 'pending' | 'paid' | 'cancelled';
export type Order = { id: string; user_id: string; plan_id: string; amount: number; status: OrderStatus; created_at: string; paid_at: string | null };

export type Flashcard = {
  id: string;
  user_id: string;
  course_id: string | null;
  note_id: string | null;
  front: string;
  back: string;
  box: number;
  due_at: string;
  reviewed_at: string | null;
  created_at: string;
};

export const TASK_KINDS: { value: TaskKind; label: string }[] = [
  { value: 'assignment', label: 'Даалгавар' },
  { value: 'exam', label: 'Шалгалт' },
  { value: 'personal', label: 'Хувийн ажил' },
];

export const PRIORITIES: { value: 1 | 2 | 3; label: string }[] = [
  { value: 1, label: 'Өндөр' },
  { value: 2, label: 'Дунд' },
  { value: 3, label: 'Бага' },
];

export const GROUP_STATUSES: { value: GroupTaskStatus; label: string }[] = [
  { value: 'todo', label: 'Хийх' },
  { value: 'doing', label: 'Хийгдэж буй' },
  { value: 'done', label: 'Дууссан' },
];

export type ThemeMode = 'dark' | 'light' | 'system';
export type Accent = 'teal' | 'blue' | 'violet' | 'amber' | 'pink';
export type TextSize = 'sm' | 'md' | 'lg';

export const ACCENTS: { value: Accent; label: string; swatch: string }[] = [
  { value: 'teal', label: 'Ногоон цэнхэр', swatch: '#2dd4bf' },
  { value: 'blue', label: 'Цэнхэр', swatch: '#60a5fa' },
  { value: 'violet', label: 'Нил ягаан', swatch: '#a78bfa' },
  { value: 'amber', label: 'Шар', swatch: '#fbbf24' },
  { value: 'pink', label: 'Ягаан', swatch: '#f472b6' },
];

/** Хичээлийн өнгө — түлхүүрээр хадгалж, горим бүрт CSS хувьсагчаар (--c-blue гэх мэт) зурна. */
export type CourseColor = 'blue' | 'green' | 'amber' | 'violet' | 'red' | 'cyan' | 'pink' | 'slate';
export const COURSE_COLORS: CourseColor[] = ['blue', 'green', 'amber', 'violet', 'red', 'cyan', 'pink', 'slate'];
export const courseColor = (c: string | null | undefined) => `var(--c-${c || 'slate'})`;
