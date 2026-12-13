-- =====================================================================
-- StudyMate — Хамгаалалт-2-ын нэмэлт схем
--   1. Premium багц (plans), захиалга (orders), QPay төлбөр (payments)
--   2. Загварын сан: ангилал, Premium, зураг, зочинд нээлттэй каталог
--   3. Профайл зураг (avatar), Premium хугацаа
--   4. Supabase Storage: avatars, template-covers bucket + бодлого
--   5. Админы график статистик
-- 0001_init.sql-ийн ДАРАА SQL Editor дээр бүтнээр нь ажиллуулна.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Профайлын нэмэлт талбар
-- ---------------------------------------------------------------------
alter table public.profiles
  add column if not exists avatar_url    text,
  add column if not exists premium_until timestamptz; -- null + plan='premium' = хугацаагүй (админ олгосон)

-- Энгийн хэрэглэгч premium_until-ээ өөрөө сунгаж чадахгүй
create or replace function public.guard_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_admin() then
    new.role := old.role;
    new.plan := old.plan;
    new.suspended := old.suspended;
    new.premium_until := old.premium_until;
  end if;
  return new;
end $$;

-- Premium хүчинтэй эсэх (хугацаа нь дууссан бол үнэгүй гэж үзнэ)
create or replace function public.has_premium(uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles
    where id = uid and plan = 'premium' and (premium_until is null or premium_until > now())
  );
$$;

-- ---------------------------------------------------------------------
-- 2. Багц (бүтээгдэхүүн), захиалга, төлбөр
--    plans 1:N orders, orders 1:N payments (нэг захиалгад олон оролдлого)
-- ---------------------------------------------------------------------
create table if not exists public.plans (
  id            text primary key,                       -- 'premium_month'
  name          text not null,
  description   text,
  price         int  not null check (price > 0),        -- төгрөгөөр
  duration_days int  not null check (duration_days > 0),
  active        boolean not null default true,
  sort          int not null default 0,
  created_at    timestamptz not null default now()
);

create table if not exists public.orders (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  plan_id    text not null references public.plans (id),
  amount     int  not null check (amount > 0),          -- захиалга үүсэх үеийн үнэ (дараа үнэ өөрчлөгдсөн ч хадгалагдана)
  status     text not null default 'pending' check (status in ('pending', 'paid', 'cancelled')),
  created_at timestamptz not null default now(),
  paid_at    timestamptz
);
create index if not exists orders_user_idx on public.orders (user_id, created_at desc);
create index if not exists orders_status_idx on public.orders (status, created_at);

create table if not exists public.payments (
  id                  uuid primary key default gen_random_uuid(),
  order_id            uuid not null references public.orders (id) on delete cascade,
  provider            text not null default 'qpay',
  invoice_id          text not null,                    -- QPay-ийн invoice_id
  qr_text             text,
  qr_image            text,                             -- base64 PNG
  short_url           text,
  bank_urls           jsonb not null default '[]'::jsonb,
  -- Webhook-ийн URL-д явах санамсаргүй нууц. Хэрэглэгчид ХЭЗЭЭ Ч буцаахгүй.
  callback_token      text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  status              text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
  provider_payment_id text,
  paid_amount         int,
  raw                 jsonb,
  mock_paid_at        timestamptz,                      -- зөвхөн QPAY_MOCK=true туршилтын горимд
  created_at          timestamptz not null default now(),
  paid_at             timestamptz
);
create index if not exists payments_order_idx on public.payments (order_id);

-- Төлбөр баталгаажсан үед нэг транзакцаар: төлбөр → захиалга → хэрэглэгчийн багц.
-- Зөвхөн сервер (service_role) дуудна. Давхар webhook ирсэн ч нэг л удаа ажиллана (idempotent).
create or replace function public.mark_payment_paid(
  p_payment uuid, p_provider_payment_id text, p_amount int, p_raw jsonb
) returns boolean
language plpgsql security definer set search_path = public as $$
declare o orders; pl plans; base timestamptz;
begin
  update payments
     set status = 'paid', paid_at = now(), provider_payment_id = p_provider_payment_id,
         paid_amount = p_amount, raw = p_raw
   where id = p_payment and status = 'pending';
  if not found then return false; end if;          -- аль хэдийн төлөгдсөн

  -- Хэрэглэгч шинэ нэхэмжлэх үүсгэснээр хуучин нь «цуцлагдсан» болсон ч, мөнгө нь орсон бол хүлээн авна
  update orders set status = 'paid', paid_at = now()
   where id = (select order_id from payments where id = p_payment) and status in ('pending', 'cancelled')
  returning * into o;
  if o.id is null then return false; end if;

  select * into pl from plans where id = o.plan_id;
  -- Premium хүчинтэй бол хугацааг нь сунгана, үгүй бол одооноос эхэлнэ
  select greatest(coalesce(premium_until, now()), now()) into base from profiles where id = o.user_id;
  update profiles
     set plan = 'premium', premium_until = base + make_interval(days => pl.duration_days)
   where id = o.user_id;
  return true;
end $$;
revoke all on function public.mark_payment_paid(uuid, text, int, jsonb) from public, anon, authenticated;

-- Бүлгийн хязгаарыг premium хугацаатай нь шалгана
create or replace function public.create_group(p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare gid uuid; code text; cnt int;
begin
  if auth.uid() is null then raise exception 'Нэвтрээгүй байна'; end if;
  select count(*) into cnt from group_members where user_id = auth.uid();
  if not has_premium() and cnt >= 3 then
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

create or replace function public.join_group(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare gid uuid; cnt int;
begin
  if auth.uid() is null then raise exception 'Нэвтрээгүй байна'; end if;
  select id into gid from groups where invite_code = upper(trim(p_code));
  if gid is null then raise exception 'Ийм кодтой бүлэг олдсонгүй'; end if;
  if exists (select 1 from group_members where group_id = gid and user_id = auth.uid()) then
    return gid;
  end if;
  select count(*) into cnt from group_members where user_id = auth.uid();
  if not has_premium() and cnt >= 3 then
    raise exception 'Үнэгүй хувилбарт 3 хүртэл бүлэгт нэгдэх боломжтой. Premium-д шилжинэ үү.';
  end if;
  insert into group_members (group_id, user_id) values (gid, auth.uid());
  return gid;
end $$;

-- RLS: багцыг хүн бүр (зочин ч) харна, захиалга/төлбөрийг өөрийнхөө эсвэл админ.
-- Захиалга, төлбөрийг клиент шууд нэмж/засаж ЧАДАХГҮЙ — зөвхөн сервер (service_role).
alter table public.plans    enable row level security;
alter table public.orders   enable row level security;
alter table public.payments enable row level security;

drop policy if exists "plans: бүгд харна" on public.plans;
create policy "plans: бүгд харна" on public.plans
  for select using (active or is_admin());
drop policy if exists "plans: админ удирдана" on public.plans;
create policy "plans: админ удирдана" on public.plans
  for all using (is_admin()) with check (is_admin());

drop policy if exists "orders: өөрийн эсвэл админ харна" on public.orders;
create policy "orders: өөрийн эсвэл админ харна" on public.orders
  for select using (user_id = auth.uid() or is_admin());

drop policy if exists "payments: өөрийн эсвэл админ харна" on public.payments;
create policy "payments: өөрийн эсвэл админ харна" on public.payments
  for select using (exists (select 1 from orders o where o.id = order_id and (o.user_id = auth.uid() or is_admin())));

-- callback_token-ыг хөтөч рүү огт гаргахгүй (баганын эрх)
revoke select on public.payments from anon, authenticated;
grant select (id, order_id, provider, invoice_id, qr_text, qr_image, short_url, bank_urls, status,
              paid_amount, created_at, paid_at) on public.payments to authenticated;

-- Төлбөр төлөгдмөгц хуудас шууд шинэчлэгдэнэ
do $$ begin
  alter publication supabase_realtime add table public.orders;
exception when duplicate_object then null; end $$;

insert into public.plans (id, name, description, price, duration_days, sort) values
  ('premium_month',    'Premium · 1 сар',    'Хязгааргүй бүлэг, бүх Premium загвар', 4900,  30,  1),
  ('premium_semester', 'Premium · 1 улирал', '4 сарын хугацаатай, 25% хямд',          14900, 120, 2)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- 3. Загварын сан → зочинд нээлттэй каталог
-- ---------------------------------------------------------------------
alter table public.note_templates
  add column if not exists category    text not null default 'study'
    check (category in ('lecture', 'exam', 'planning', 'project', 'study')),
  add column if not exists description text,
  add column if not exists is_premium  boolean not null default false,
  add column if not exists cover_url   text,
  add column if not exists uses        int not null default 0;

update public.note_templates set category = 'lecture',  description = 'Лекцийн гол санаа, асуулт, хийх ажлыг нэг дор.' where name = 'Лекцийн тэмдэглэл' and description is null;
update public.note_templates set category = 'exam',     description = 'Давтах сэдэв, сул талаа жагсааж шалгалтдаа бэлдэнэ.' where name = 'Шалгалтын бэлтгэл' and description is null;
update public.note_templates set category = 'planning', description = 'Улирлын зорилго, явцын шалгалт, бие даалтаа төлөвлөнө.' where name = 'Улирлын төлөвлөгөө' and description is null;

insert into public.note_templates (name, category, description, is_premium, blocks)
select * from (values
  ('Бие даалтын төлөвлөгөө', 'project', 'Төслийг үе шат, хугацаа, хариуцагчаар задлах Premium загвар.', true,
   '[{"id":"t1","type":"h1","text":"Бие даалт: "},{"id":"t2","type":"p","text":"Хугацаа: "},{"id":"t3","type":"h2","text":"Үе шат"},{"id":"t4","type":"todo","text":"Сэдэв батлуулах","checked":false},{"id":"t5","type":"todo","text":"Судалгаа","checked":false},{"id":"t6","type":"todo","text":"Илтгэл бэлдэх","checked":false},{"id":"t7","type":"h2","text":"Эх сурвалж"},{"id":"t8","type":"bullet","text":""}]'::jsonb),
  ('Cornell тэмдэглэл', 'lecture', 'Түлхүүр үг, тэмдэглэл, дүгнэлт гэсэн 3 хэсэгтэй Premium арга.', true,
   '[{"id":"t1","type":"h1","text":"Cornell: "},{"id":"t2","type":"h2","text":"Түлхүүр үг / асуулт"},{"id":"t3","type":"bullet","text":""},{"id":"t4","type":"h2","text":"Тэмдэглэл"},{"id":"t5","type":"p","text":""},{"id":"t6","type":"h2","text":"Дүгнэлт"},{"id":"t7","type":"quote","text":"Энэ лекцийг 2 өгүүлбэрээр:"}]'::jsonb),
  ('7 хоногийн тойм', 'planning', 'Өнгөрсөн 7 хоногоо дүгнэж, дараагийнхаа 3 гол ажлыг сонгоно.', false,
   '[{"id":"t1","type":"h1","text":"7 хоногийн тойм"},{"id":"t2","type":"h2","text":"Амжилттай болсон"},{"id":"t3","type":"bullet","text":""},{"id":"t4","type":"h2","text":"Сайжруулах"},{"id":"t5","type":"bullet","text":""},{"id":"t6","type":"h2","text":"Дараагийн 3 гол ажил"},{"id":"t7","type":"todo","text":"","checked":false}]'::jsonb)
) as v(name, category, description, is_premium, blocks)
where not exists (select 1 from public.note_templates t where t.name = v.name);

-- Агуулгыг (blocks) зөвхөн үнэгүй загвар эсвэл Premium хэрэглэгч, админ уншина. Зочин үнэгүйг нь урьдчилж харна.
drop policy if exists "templates: нэвтэрсэн хэрэглэгч харна" on public.note_templates;
drop policy if exists "templates: агуулга харах" on public.note_templates;
create policy "templates: агуулга харах" on public.note_templates
  for select using (not is_premium or has_premium() or is_admin());

-- Каталог: агуулгагүйгээр (нэр, ангилал, тайлбар…) бүх загварыг хайх, шүүх, эрэмбэлэх, хуудаслах.
-- security definer тул Premium загварын нэр зочинд харагдана, харин blocks буцаахгүй.
create or replace function public.search_templates(
  p_q text default '', p_category text default null, p_tier text default 'all',
  p_sort text default 'new', p_page int default 1, p_page_size int default 9
) returns table (
  id uuid, name text, category text, description text, is_premium boolean,
  cover_url text, uses int, block_count int, created_at timestamptz, total_count bigint
)
language sql stable security definer set search_path = public as $$
  select t.id, t.name, t.category, t.description, t.is_premium, t.cover_url, t.uses,
         jsonb_array_length(t.blocks), t.created_at,
         count(*) over () as total_count
    from note_templates t
   where (coalesce(p_q, '') = '' or t.name ilike '%' || p_q || '%' or t.description ilike '%' || p_q || '%')
     and (p_category is null or t.category = p_category)
     and (p_tier = 'all' or (p_tier = 'free' and not t.is_premium) or (p_tier = 'premium' and t.is_premium))
   order by
     case when p_sort = 'popular' then t.uses end desc nulls last,
     case when p_sort = 'name'    then t.name end asc,
     case when p_sort = 'old'     then t.created_at end asc,
     t.created_at desc
   limit greatest(1, least(p_page_size, 48))
  offset (greatest(p_page, 1) - 1) * greatest(1, least(p_page_size, 48));
$$;
grant execute on function public.search_templates(text, text, text, text, int, int) to anon, authenticated;

-- Загварын дэлгэрэнгүй: мэдээлэл хүн бүрт, агуулга (blocks) зөвхөн эрхтэй хүнд (locked = true бол нуусан)
create or replace function public.template_detail(p_id uuid)
returns table (id uuid, name text, category text, description text, is_premium boolean, cover_url text,
               uses int, created_at timestamptz, block_count int, locked boolean, blocks jsonb)
language sql stable security definer set search_path = public as $$
  select t.id, t.name, t.category, t.description, t.is_premium, t.cover_url, t.uses, t.created_at,
         jsonb_array_length(t.blocks),
         (t.is_premium and not has_premium() and not is_admin()),
         case when t.is_premium and not has_premium() and not is_admin() then null else t.blocks end
    from note_templates t where t.id = p_id;
$$;
grant execute on function public.template_detail(uuid) to anon, authenticated;

-- Загвар ашиглагдсан тоо (эрэмбэлэхэд)
create or replace function public.bump_template_use(p_id uuid) returns void
language sql security definer set search_path = public as $$
  update note_templates set uses = uses + 1
   where id = p_id and auth.uid() is not null and (not is_premium or has_premium());
$$;

-- ---------------------------------------------------------------------
-- 4. Supabase Storage — зураг (хэмжээ, төрлийн хязгаар bucket түвшинд)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars',         'avatars',         true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('template-covers', 'template-covers', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- avatars/<user_id>/... — хэрэглэгч зөвхөн өөрийн хавтас руу бичнэ
drop policy if exists "avatars: өөрийн хавтас руу нэмэх" on storage.objects;
create policy "avatars: өөрийн хавтас руу нэмэх" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatars: өөрийн файл засах" on storage.objects;
create policy "avatars: өөрийн файл засах" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatars: өөрийн файл устгах" on storage.objects;
create policy "avatars: өөрийн файл устгах" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- template-covers — зөвхөн админ
drop policy if exists "covers: админ удирдана" on storage.objects;
create policy "covers: админ удирдана" on storage.objects
  for all to authenticated
  using (bucket_id = 'template-covers' and public.is_admin())
  with check (bucket_id = 'template-covers' and public.is_admin());

-- ---------------------------------------------------------------------
-- 5. Админы статистик (KPI + график)
-- ---------------------------------------------------------------------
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
    'feedback_open',      (select count(*) from feedback where status <> 'resolved'),
    'premium_users',      (select count(*) from profiles where plan = 'premium' and (premium_until is null or premium_until > now())),
    'revenue_30d',        (select coalesce(sum(amount), 0) from orders where status = 'paid' and paid_at >= now() - interval '30 days'),
    'revenue_total',      (select coalesce(sum(amount), 0) from orders where status = 'paid'),
    'orders_paid',        (select count(*) from orders where status = 'paid'),
    'orders_pending',     (select count(*) from orders where status = 'pending')
  ) into r;
  return r;
end $$;

-- Сүүлийн N өдрийн өдөр тутмын: шинэ хэрэглэгч, төлөгдсөн захиалга, орлого
create or replace function public.admin_daily(p_days int default 30)
returns table (day date, signups int, orders int, revenue int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Зөвхөн админд'; end if;
  return query
  select d::date,
         (select count(*)::int from profiles p where p.created_at::date = d::date),
         (select count(*)::int from orders o where o.status = 'paid' and o.paid_at::date = d::date),
         (select coalesce(sum(o.amount), 0)::int from orders o where o.status = 'paid' and o.paid_at::date = d::date)
    from generate_series(current_date - (least(greatest(p_days, 7), 90) - 1), current_date, interval '1 day') d
   order by 1;
end $$;

-- ---------------------------------------------------------------------
-- 6. Давтлагын карт (Leitner систем) — StudyMate-ийн онцгой боломж
--    courses 1:N flashcards, notes 1:N flashcards, flashcards 1:N card_reviews
-- ---------------------------------------------------------------------
create table if not exists public.flashcards (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id   uuid references public.courses (id) on delete set null,
  note_id     uuid references public.notes (id) on delete set null,
  front       text not null check (char_length(front) between 1 and 500),
  back        text not null check (char_length(back) between 1 and 2000),
  box         smallint not null default 1 check (box between 1 and 5), -- Leitner хайрцаг
  due_at      timestamptz not null default now(),
  reviewed_at timestamptz,
  created_at  timestamptz not null default now(),
  unique (user_id, front, note_id)
);
create index if not exists flashcards_due_idx on public.flashcards (user_id, due_at);

create table if not exists public.card_reviews (
  id          uuid primary key default gen_random_uuid(),
  card_id     uuid not null references public.flashcards (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  correct     boolean not null,
  box_before  smallint not null,
  reviewed_at timestamptz not null default now()
);
create index if not exists card_reviews_user_idx on public.card_reviews (user_id, reviewed_at);

alter table public.flashcards   enable row level security;
alter table public.card_reviews enable row level security;
drop policy if exists "flashcards: өөрийн" on public.flashcards;
create policy "flashcards: өөрийн" on public.flashcards
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "card_reviews: өөрийн харах" on public.card_reviews;
create policy "card_reviews: өөрийн харах" on public.card_reviews
  for select using (user_id = auth.uid());

-- Үнэгүй хувилбарт 50 карт хүртэл (сервер талд шалгана — клиентийг тойрч болохгүй)
create or replace function public.limit_flashcards() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not has_premium(new.user_id) and (select count(*) from flashcards where user_id = new.user_id) >= 50 then
    raise exception 'Үнэгүй хувилбарт 50 карт хүртэл. Premium-д шилжиж хязгааргүй болгоно уу.';
  end if;
  return new;
end $$;
drop trigger if exists flashcards_limit on public.flashcards;
create trigger flashcards_limit before insert on public.flashcards
  for each row execute function public.limit_flashcards();

-- Картанд хариулах: Leitner дүрэм (зөв → дараагийн хайрцаг, буруу → 1-р хайрцаг)
-- Хайрцаг 1..5 → дараагийн давталт 1, 2, 4, 8, 16 өдрийн дараа
create or replace function public.review_card(p_card uuid, p_correct boolean) returns public.flashcards
language plpgsql security definer set search_path = public as $$
declare c flashcards; nb smallint;
begin
  select * into c from flashcards where id = p_card and user_id = auth.uid() for update;
  if c.id is null then raise exception 'Карт олдсонгүй'; end if;
  nb := case when p_correct then least(c.box + 1, 5) else 1 end;
  insert into card_reviews (card_id, user_id, correct, box_before) values (c.id, auth.uid(), p_correct, c.box);
  update flashcards
     set box = nb,
         reviewed_at = now(),
         due_at = case when p_correct then now() + make_interval(days => (1 << (nb - 1)))
                       else now() + interval '10 minutes' end
   where id = c.id
  returning * into c;
  return c;
end $$;
