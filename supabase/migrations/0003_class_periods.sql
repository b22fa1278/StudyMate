-- =====================================================================
-- Хэрэглэгч бүр өөрийн сургуулийн хичээлийн цагийг (1-р цаг, 2-р цаг …) тохируулна.
-- null = анхдагч 90 минутын цагууд (src/lib/periods.ts).
-- 0002-ын ДАРАА SQL Editor дээр ажиллуулна. Дахин ажиллуулахад алдаагүй.
-- =====================================================================
alter table public.profiles add column if not exists class_periods jsonb;

alter table public.profiles drop constraint if exists profiles_class_periods_check;
alter table public.profiles add constraint profiles_class_periods_check
  check (class_periods is null or (jsonb_typeof(class_periods) = 'array' and jsonb_array_length(class_periods) between 1 and 12));
