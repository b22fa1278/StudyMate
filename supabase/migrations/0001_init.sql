-- =====================================================================
-- StudyMate — өгөгдлийн сангийн анхны схем (Supabase / PostgreSQL)
-- Хүснэгт, RLS бодлого, сануулгын триггер, бүлгийн RPC, админ статистик
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. Хүснэгтүүд
-- ---------------------------------------------------------------------

-- Хэрэглэгчийн профайл (auth.users-тэй 1:1)
create table public.profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  full_name         text,
  school            text,
  major             text,
  role              text not null default 'student' check (role in ('student', 'admin')),
  plan              text not null default 'free' check (plan in ('free', 'premium')),
  suspended         boolean not null default false,
  -- сануулгын анхдагч хугацаа, минутаар (3 өдөр, 1 өдөр, 3 цаг) — FR-06
  default_reminders int[] not null default '{4320,1440,180}',
  -- харагдах байдал (Тохиргоо → Харагдах байдал)
  theme_mode        text not null default 'dark' check (theme_mode in ('dark', 'light', 'system')),
  accent            text not null default 'teal' check (accent in ('teal', 'blue', 'violet', 'amber', 'pink')),
  text_size         text not null default 'md' check (text_size in ('sm', 'md', 'lg')),
  last_seen_at      timestamptz default now(),
  created_at        timestamptz not null default now()
);

-- Хичээлүүд — FR-02
create table public.courses (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 100),
  teacher    text,
  room       text,
  color      text not null default 'blue' check (color in ('blue', 'green', 'amber', 'violet', 'red', 'cyan', 'pink', 'slate')),
  created_at timestamptz not null default now()
);

-- Долоо хоногийн цагийн хуваарь — FR-03
create table public.schedule_slots (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id  uuid not null references public.courses (id) on delete cascade,
  weekday    smallint not null check (weekday between 1 and 7), -- 1 = Даваа ... 7 = Ням
  start_time time not null,
  end_time   time not null,
  kind       text not null default 'Лекц',
  check (end_time > start_time)
);

-- Хийх ажил — FR-04, FR-05
create table public.tasks (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id        uuid references public.courses (id) on delete set null,
  title            text not null check (char_length(title) between 1 and 200),
  description      text,
  kind             text not null default 'assignment' check (kind in ('assignment', 'exam', 'personal')),
  priority         smallint not null default 2 check (priority between 1 and 3), -- 1 өндөр, 3 бага
  due_at           timestamptz,
  status           text not null default 'todo' check (status in ('todo', 'done')),
  completed_at     timestamptz,
  reminder_offsets int[] not null default '{}', -- минутаар, хугацаанаас өмнө
  created_at       timestamptz not null default now()
);
create index tasks_user_due_idx on public.tasks (user_id, due_at);

-- Бүлгүүд — FR-20
create table public.groups (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 100),
  invite_code text not null unique,
  leader_id   uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now()
);

create table public.group_members (
  group_id  uuid not null references public.groups (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

-- Бүлгийн ажил — FR-21, FR-22
create table public.group_tasks (
  id           uuid primary key default gen_random_uuid(),
  group_id     uuid not null references public.groups (id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 200),
  description  text,
  assignee_id  uuid references public.profiles (id) on delete set null,
  due_at       timestamptz,
  status       text not null default 'todo' check (status in ('todo', 'doing', 'done')),
  created_by   uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  completed_at timestamptz
);
create index group_tasks_assignee_idx on public.group_tasks (assignee_id, status);

-- Тэмдэглэлийн хуудас (Notion шиг блокууд) — FR-07, FR-23
create table public.notes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id  uuid references public.courses (id) on delete set null,
  group_id   uuid references public.groups (id) on delete cascade,
  title      text not null default 'Гарчиггүй',
  blocks     jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Pomodoro бүртгэл — FR-09
create table public.focus_sessions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id    uuid references public.courses (id) on delete set null,
  started_at   timestamptz not null,
  duration_min int not null check (duration_min > 0 and duration_min <= 180)
);
create index focus_sessions_user_idx on public.focus_sessions (user_id, started_at);

-- Сануулга — FR-06 (триггерээр автоматаар үүснэ)
create table public.reminders (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  task_id       uuid references public.tasks (id) on delete cascade,
  group_task_id uuid references public.group_tasks (id) on delete cascade,
  remind_at     timestamptz not null,
  notified_app  boolean not null default false, -- апп/вэб мэдэгдэл үзүүлсэн эсэх
  emailed       boolean not null default false, -- и-мэйл илгээсэн эсэх
  created_at    timestamptz not null default now(),
  check (task_id is not null or group_task_id is not null)
);
create index reminders_due_idx on public.reminders (remind_at) where not emailed or not notified_app;

-- Санал, гомдол — FR-31
create table public.feedback (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid default auth.uid() references public.profiles (id) on delete set null,
  message    text not null check (char_length(message) between 1 and 2000),
  status     text not null default 'new' check (status in ('new', 'reviewing', 'resolved')),
  created_at timestamptz not null default now()
);

-- Системийн мэдэгдэл — FR-33
create table public.announcements (
  id         uuid primary key default gen_random_uuid(),
  message    text not null,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

-- Тэмдэглэлийн загварын сан — FR-13, FR-34
create table public.note_templates (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  blocks     jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 2. Туслах функцууд (RLS дотор давталтгүй ашиглахын тулд security definer)
-- ---------------------------------------------------------------------

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.is_group_member(gid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from group_members where group_id = gid and user_id = auth.uid());
$$;

create or replace function public.is_group_leader(gid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from groups where id = gid and leader_id = auth.uid());
$$;

create or replace function public.shares_group(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from group_members a join group_members b on a.group_id = b.group_id
    where a.user_id = auth.uid() and b.user_id = other
  );
$$;

-- ---------------------------------------------------------------------
-- 3. Триггерүүд
-- ---------------------------------------------------------------------

-- Шинэ хэрэглэгч бүртгүүлэхэд профайл үүсгэх
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name',
                           new.raw_user_meta_data ->> 'name',
                           split_part(new.email, '@', 1)));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_user();

-- Энгийн хэрэглэгч өөрийн role/plan/suspended-ийг өөрчлөхгүй
create or replace function public.guard_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_admin() then
    new.role := old.role;
    new.plan := old.plan;
    new.suspended := old.suspended;
  end if;
  return new;
end $$;

create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile();

-- Дууссан хугацааг автоматаар бөглөх
create or replace function public.set_completed_at() returns trigger
language plpgsql as $$
begin
  if new.status = 'done' and (tg_op = 'INSERT' or old.status is distinct from 'done') then
    new.completed_at := now();
  elsif new.status <> 'done' then
    new.completed_at := null;
  end if;
  return new;
end $$;

create trigger tasks_completed before insert or update of status on public.tasks
  for each row execute function public.set_completed_at();
create trigger group_tasks_completed before insert or update of status on public.group_tasks
  for each row execute function public.set_completed_at();

-- Тэмдэглэлийн updated_at
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;

create trigger notes_touch before update on public.notes
  for each row execute function public.touch_updated_at();

-- Хувийн ажлын сануулгыг дахин тооцох — FR-06
create or replace function public.sync_task_reminders() returns trigger
language plpgsql security definer set search_path = public as $$
declare o int;
begin
  delete from reminders where task_id = new.id and not notified_app and not emailed;
  if new.status = 'todo' and new.due_at is not null then
    foreach o in array coalesce(new.reminder_offsets, '{}') loop
      if new.due_at - make_interval(mins => o) > now() then
        insert into reminders (user_id, task_id, remind_at)
        values (new.user_id, new.id, new.due_at - make_interval(mins => o));
      end if;
    end loop;
  end if;
  return new;
end $$;

create trigger tasks_reminders
  after insert or update of due_at, reminder_offsets, status on public.tasks
  for each row execute function public.sync_task_reminders();

-- Бүлгийн ажлын сануулга: хариуцагчийн анхдагч тохиргоогоор
create or replace function public.sync_group_task_reminders() returns trigger
language plpgsql security definer set search_path = public as $$
declare o int; offs int[];
begin
  delete from reminders where group_task_id = new.id and not notified_app and not emailed;
  if new.status <> 'done' and new.due_at is not null and new.assignee_id is not null then
    select default_reminders into offs from profiles where id = new.assignee_id;
    foreach o in array coalesce(offs, '{}') loop
      if new.due_at - make_interval(mins => o) > now() then
        insert into reminders (user_id, group_task_id, remind_at)
        values (new.assignee_id, new.id, new.due_at - make_interval(mins => o));
      end if;
    end loop;
  end if;
  return new;
end $$;

create trigger group_tasks_reminders
  after insert or update of due_at, assignee_id, status on public.group_tasks
  for each row execute function public.sync_group_task_reminders();

-- ---------------------------------------------------------------------
-- 4. RPC функцууд
-- ---------------------------------------------------------------------

-- Сүүлд идэвхтэй байсан хугацаа (MAU тооцоход)
create or replace function public.touch_last_seen() returns void
language sql security definer set search_path = public as $$
  update profiles set last_seen_at = now() where id = auth.uid();
$$;

-- Бүлэг үүсгэх (үнэгүй хувилбарт 3 хүртэл бүлэг) — FR-20, FR-14
create or replace function public.create_group(p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare gid uuid; code text; cnt int; pl text;
begin
  if auth.uid() is null then raise exception 'Нэвтрээгүй байна'; end if;
  select plan into pl from profiles where id = auth.uid();
  select count(*) into cnt from group_members where user_id = auth.uid();
  if coalesce(pl, 'free') = 'free' and cnt >= 3 then
    raise exception 'Үнэгүй хувилбарт 3 хүртэл бүлэгт нэгдэх боломжтой. Premium-д шилжинэ үү.';
  end if;
  loop
    code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    exit when not exists (select 1 from groups where invite_code = code);
  end loop;
  insert into groups (name, invite_code, leader_id) values (trim(p_name), code, auth.uid()) returning id into gid;
  insert into group_members (group_id, user_id) values (gid, auth.uid());
  return gid;
end $$;

-- Урилгын кодоор нэгдэх — FR-20
create or replace function public.join_group(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare gid uuid; cnt int; pl text;
begin
  if auth.uid() is null then raise exception 'Нэвтрээгүй байна'; end if;
  select id into gid from groups where invite_code = upper(trim(p_code));
  if gid is null then raise exception 'Ийм кодтой бүлэг олдсонгүй'; end if;
  if exists (select 1 from group_members where group_id = gid and user_id = auth.uid()) then
    return gid;
  end if;
  select plan into pl from profiles where id = auth.uid();
  select count(*) into cnt from group_members where user_id = auth.uid();
  if coalesce(pl, 'free') = 'free' and cnt >= 3 then
    raise exception 'Үнэгүй хувилбарт 3 хүртэл бүлэгт нэгдэх боломжтой. Premium-д шилжинэ үү.';
  end if;
  insert into group_members (group_id, user_id) values (gid, auth.uid());
  return gid;
end $$;

-- Бүлгээс гарах
create or replace function public.leave_group(gid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare others int;
begin
  select count(*) into others from group_members where group_id = gid and user_id <> auth.uid();
  if is_group_leader(gid) then
    if others > 0 then
      raise exception 'Эхлээд ахлагчийн эрхийг өөр гишүүнд шилжүүлнэ үү';
    end if;
    delete from groups where id = gid; -- ганцаараа бол бүлгийг устгана
  else
    delete from group_members where group_id = gid and user_id = auth.uid();
    update group_tasks set assignee_id = null where group_id = gid and assignee_id = auth.uid() and status <> 'done';
  end if;
end $$;

-- Гишүүн хасах — FR-24
create or replace function public.remove_member(gid uuid, uid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_group_leader(gid) then raise exception 'Зөвхөн ахлагч гишүүн хасах эрхтэй'; end if;
  if uid = auth.uid() then raise exception 'Ахлагч өөрийгөө хасах боломжгүй'; end if;
  delete from group_members where group_id = gid and user_id = uid;
  update group_tasks set assignee_id = null where group_id = gid and assignee_id = uid and status <> 'done';
end $$;

-- Ахлагчийн эрх шилжүүлэх — FR-24
create or replace function public.transfer_leadership(gid uuid, uid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_group_leader(gid) then raise exception 'Зөвхөн ахлагч эрхээ шилжүүлнэ'; end if;
  if not exists (select 1 from group_members where group_id = gid and user_id = uid) then
    raise exception 'Энэ хэрэглэгч бүлгийн гишүүн биш';
  end if;
  update groups set leader_id = uid where id = gid;
end $$;

-- Хоцорсон гишүүнд дахин сануулах (TO-BE бүлгийн процесс)
create or replace function public.nudge_member(p_task uuid) returns void
language plpgsql security definer set search_path = public as $$
declare t group_tasks;
begin
  select * into t from group_tasks where id = p_task;
  if t.id is null then raise exception 'Ажил олдсонгүй'; end if;
  if not is_group_leader(t.group_id) then raise exception 'Зөвхөн ахлагч сануулга илгээнэ'; end if;
  if t.assignee_id is null then raise exception 'Энэ ажилд хариуцагч оноогоогүй байна'; end if;
  insert into reminders (user_id, group_task_id, remind_at) values (t.assignee_id, t.id, now());
end $$;

-- Админы KPI — FR-32
create or replace function public.admin_stats() returns json
language plpgsql stable security definer set search_path = public as $$
declare r json;
begin
  if not is_admin() then raise exception 'Зөвхөн админд'; end if;
  select json_build_object(
    'total_users',        (select count(*) from profiles),
    'active_30d',         (select count(*) from profiles where last_seen_at >= now() - interval '30 days'),
    'new_7d',             (select count(*) from profiles where created_at >= now() - interval '7 days'),
    'reminders_due_30d',  (select count(*) from reminders where remind_at between now() - interval '30 days' and now()),
    'reminders_sent_30d', (select count(*) from reminders where remind_at between now() - interval '30 days' and now()
                                                             and (notified_app or emailed)),
    'tasks_total',        (select count(*) from tasks),
    'focus_minutes_30d',  (select coalesce(sum(duration_min), 0) from focus_sessions where started_at >= now() - interval '30 days'),
    'feedback_open',      (select count(*) from feedback where status <> 'resolved')
  ) into r;
  return r;
end $$;

-- ---------------------------------------------------------------------
-- 5. Row Level Security
-- ---------------------------------------------------------------------

alter table public.profiles       enable row level security;
alter table public.courses        enable row level security;
alter table public.schedule_slots enable row level security;
alter table public.tasks          enable row level security;
alter table public.groups         enable row level security;
alter table public.group_members  enable row level security;
alter table public.group_tasks    enable row level security;
alter table public.notes          enable row level security;
alter table public.focus_sessions enable row level security;
alter table public.reminders      enable row level security;
alter table public.feedback       enable row level security;
alter table public.announcements  enable row level security;
alter table public.note_templates enable row level security;

-- profiles
create policy "profiles: өөрийн, бүлгийн гишүүд, админ харна" on public.profiles
  for select using (id = auth.uid() or shares_group(id) or is_admin());
create policy "profiles: өөрийн эсвэл админ засна" on public.profiles
  for update using (id = auth.uid() or is_admin());

-- Хувийн хүснэгтүүд: зөвхөн эзэмшигч
create policy "courses: өөрийн" on public.courses
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "slots: өөрийн" on public.schedule_slots
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "tasks: өөрийн" on public.tasks
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "focus: өөрийн" on public.focus_sessions
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "reminders: өөрийн харах" on public.reminders
  for select using (user_id = auth.uid());
create policy "reminders: өөрийн тэмдэглэх" on public.reminders
  for update using (user_id = auth.uid());

-- groups (үүсгэх нь create_group RPC-ээр)
create policy "groups: гишүүд харна" on public.groups
  for select using (is_group_member(id) or is_admin());
create policy "groups: ахлагч засна" on public.groups
  for update using (leader_id = auth.uid());
create policy "groups: ахлагч устгана" on public.groups
  for delete using (leader_id = auth.uid());

-- group_members (нэгдэх, гарах нь RPC-ээр)
create policy "members: гишүүд харна" on public.group_members
  for select using (is_group_member(group_id));

-- group_tasks
create policy "group_tasks: гишүүд харна" on public.group_tasks
  for select using (is_group_member(group_id));
create policy "group_tasks: гишүүд нэмнэ" on public.group_tasks
  for insert with check (
    is_group_member(group_id)
    and (assignee_id is null or exists (select 1 from group_members m
                                         where m.group_id = group_tasks.group_id and m.user_id = assignee_id))
  );
create policy "group_tasks: гишүүд засна" on public.group_tasks
  for update using (is_group_member(group_id))
  with check (
    is_group_member(group_id)
    and (assignee_id is null or exists (select 1 from group_members m
                                         where m.group_id = group_tasks.group_id and m.user_id = assignee_id))
  );
create policy "group_tasks: ахлагч эсвэл үүсгэгч устгана" on public.group_tasks
  for delete using (is_group_leader(group_id) or created_by = auth.uid());

-- notes: хувийн эсвэл бүлгийн хуваалцсан
create policy "notes: харах" on public.notes
  for select using (user_id = auth.uid() or (group_id is not null and is_group_member(group_id)));
create policy "notes: нэмэх" on public.notes
  for insert with check (user_id = auth.uid() and (group_id is null or is_group_member(group_id)));
create policy "notes: засах" on public.notes
  for update using (user_id = auth.uid() or (group_id is not null and is_group_member(group_id)));
create policy "notes: устгах" on public.notes
  for delete using (user_id = auth.uid() or (group_id is not null and is_group_leader(group_id)));

-- feedback
create policy "feedback: илгээх" on public.feedback
  for insert with check (user_id = auth.uid());
create policy "feedback: өөрийн эсвэл админ харна" on public.feedback
  for select using (user_id = auth.uid() or is_admin());
create policy "feedback: админ засна" on public.feedback
  for update using (is_admin());

-- announcements
create policy "announcements: нэвтэрсэн хэрэглэгч харна" on public.announcements
  for select using (auth.uid() is not null and (active or is_admin()));
create policy "announcements: админ удирдана" on public.announcements
  for all using (is_admin()) with check (is_admin());

-- note_templates
create policy "templates: нэвтэрсэн хэрэглэгч харна" on public.note_templates
  for select using (auth.uid() is not null);
create policy "templates: админ удирдана" on public.note_templates
  for all using (is_admin()) with check (is_admin());

-- ---------------------------------------------------------------------
-- 6. Realtime (бүлгийн ажлын самбар шууд шинэчлэгдэх)
-- ---------------------------------------------------------------------
alter publication supabase_realtime add table public.group_tasks;

-- ---------------------------------------------------------------------
-- 7. Анхдагч загварууд — FR-13
-- ---------------------------------------------------------------------
insert into public.note_templates (name, blocks) values
('Лекцийн тэмдэглэл', '[
  {"id":"t1","type":"h1","text":"Лекц: "},
  {"id":"t2","type":"p","text":"Огноо: "},
  {"id":"t3","type":"h2","text":"Гол ойлголтууд"},
  {"id":"t4","type":"bullet","text":""},
  {"id":"t5","type":"h2","text":"Асуулт"},
  {"id":"t6","type":"bullet","text":""},
  {"id":"t7","type":"h2","text":"Хийх ажил"},
  {"id":"t8","type":"todo","text":"","checked":false}
]'::jsonb),
('Шалгалтын бэлтгэл', '[
  {"id":"t1","type":"h1","text":"Шалгалтын бэлтгэл"},
  {"id":"t2","type":"p","text":"Шалгалтын огноо: "},
  {"id":"t3","type":"h2","text":"Давтах сэдвүүд"},
  {"id":"t4","type":"todo","text":"Сэдэв 1","checked":false},
  {"id":"t5","type":"todo","text":"Сэдэв 2","checked":false},
  {"id":"t6","type":"h2","text":"Сул тал"},
  {"id":"t7","type":"bullet","text":""},
  {"id":"t8","type":"quote","text":"Өдөр бүр 2 Pomodoro давтлага хийх"}
]'::jsonb),
('Улирлын төлөвлөгөө', '[
  {"id":"t1","type":"h1","text":"Улирлын төлөвлөгөө"},
  {"id":"t2","type":"h2","text":"Зорилго"},
  {"id":"t3","type":"bullet","text":""},
  {"id":"t4","type":"h2","text":"Явцын шалгалтууд"},
  {"id":"t5","type":"todo","text":"","checked":false},
  {"id":"t6","type":"h2","text":"Бие даалтууд"},
  {"id":"t7","type":"todo","text":"","checked":false}
]'::jsonb);
