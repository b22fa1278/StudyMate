# StudyMate — оюутны суралцах төлөвлөгч

Хичээлийн хуваарь, хийх ажил, сануулга, Notion шиг тэмдэглэл, Pomodoro, ахицын тайлан, бүлгийн хамтын ажлыг нэг дор, **монгол хэл дээр** багтаасан вэб апп (PWA — утсанд апп шиг суулгана).

**Технологи:** Next.js 14 (App Router, TypeScript) · Tailwind CSS · Supabase (Postgres, Auth, RLS, Realtime, Edge Functions) · Vercel

---

## Боломжууд

| Хэсэг | Юу хийх вэ | Шаардлага |
|---|---|---|
| Нэвтрэх | И-мэйл/нууц үг, Google-ээр нэвтрэх | FR-01 |
| Өнөөдөр | «Дараагийн алхам», өнөөдөр/7 хоног/хоцорсон ажил, өнөөдрийн хичээл, 7 хоногийн төвлөрөл | FR-05 |
| Хуваарь | Хичээл (өнгө, багш, өрөө), 7 хоногийн хүснэгт, .ics экспорт | FR-02, FR-12 |
| Хийх ажил | Даалгавар/шалгалт/хувийн ажил, ач холбогдол, хугацаа, шүүлтүүр | FR-03, FR-04 |
| Сануулга | Ажил бүрт 7 хоног…15 минутын өмнө; хөтөч/утасны мэдэгдэл + и-мэйл | FR-06 |
| Хуанли | Сарын харагдац, өдөр сонгож ажил нэмэх | FR-11 |
| Тэмдэглэл | Блок засварлагч («/» цэс, `#`, `-`, `[]`, `>`), загвар, автоматаар хадгалах | FR-07, FR-08, FR-13 |
| Төвлөрөх | Pomodoro 25/5/15 (тохируулна), хичээлээр бүртгэнэ | FR-09 |
| Ахиц | 7 хоног/30 өдөр/улирлаар төвлөрөл, дуусгасан ажил, хугацаандаа %, цуваа | FR-10 |
| Бүлэг | Урилгын код, канбан самбар (чирж зөөнө), хариуцагч, ахлагчийн сануулга, хуваалцсан тэмдэглэл, шууд шинэчлэл | FR-20 – FR-24 |
| Тохиргоо | Профайл, сануулгын анхдагч, **бараан/цайвар/системийн горим, 5 өнгө, текстийн хэмжээ**, санал хүсэлт, бүртгэл устгах | |
| Админ | KPI (MAU, сануулга хүргэлт…), хэрэглэгч түдгэлзүүлэх/багц, санал хүсэлт, системийн мэдэгдэл, загварын сан | FR-30 – FR-34 |

---

## Ажиллуулах заавар

### 1. Шаардлага
- Node.js 18.18+ (20 LTS зөвлөнө)
- Үнэгүй [Supabase](https://supabase.com) бүртгэл

### 2. Supabase төсөл үүсгэх
1. supabase.com → **New project** (бүс: Singapore эсвэл Tokyo — Монголд хамгийн ойр).
2. **SQL Editor** → `supabase/migrations/0001_init.sql` файлын агуулгыг бүтнээр нь хуулж **Run**. Бүх хүснэгт, RLS эрх, триггер, функц, анхны 3 тэмдэглэлийн загвар үүснэ.
3. **Authentication → URL Configuration**:
   - Site URL: `http://localhost:3000` (deploy хийсний дараа Vercel хаягаа)
   - Redirect URLs: `http://localhost:3000/auth/callback`, `https://<таны-домэйн>/auth/callback`
4. (Сонголтоор) Google-ээр нэвтрэх: **Authentication → Providers → Google** → Google Cloud Console-оос авсан Client ID/Secret оруулна. Google талд redirect URI: `https://<PROJECT_REF>.supabase.co/auth/v1/callback`.
5. (Сонголтоор) Туршилтад и-мэйл баталгаажуулалтыг унтраах: **Authentication → Providers → Email → Confirm email** унтраах.

### 3. Орчны хувьсагч
```bash
cp .env.example .env.local
```
`.env.local`-д Supabase → **Project Settings → API** хэсгээс:
```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...   # зөвхөн бүртгэл устгахад, хэзээ ч олон нийтэд бүү гарга
```

### 4. Суулгаж ажиллуулах
```bash
npm install
npm run dev
```
→ http://localhost:3000 нээгээд бүртгүүлнэ.

Бусад команд: `npm run build` (production build), `npm run typecheck`, `npm run lint`.

### 5. Өөрийгөө админ болгох
Бүртгүүлсний дараа Supabase SQL Editor дээр:
```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'таны@имэйл.mn');
```
Хажуугийн цэсэнд **Админ** холбоос гарч ирнэ.

---

## Deploy (Vercel)
1. Кодоо GitHub руу push хийнэ.
2. [vercel.com](https://vercel.com) → **Add New Project** → репо сонгоно (Framework: Next.js автоматаар танина).
3. **Environment Variables**-д дээрх 3 хувьсагчийг оруулна → **Deploy**.
4. Supabase → Authentication → URL Configuration-д Vercel хаягаа нэмнэ.

## И-мэйл сануулга (сонголтоор)
Хөтөч/утасны мэдэгдэл апп нээлттэй үед шууд ажиллана. Апп хаалттай үед ч сануулга очуулахын тулд:

1. [resend.com](https://resend.com)-оос API key авна (сард 3000 имэйл үнэгүй).
2. Supabase CLI суулгаад:
   ```bash
   supabase login
   supabase link --project-ref <PROJECT_REF>
   supabase secrets set RESEND_API_KEY=re_xxx REMINDER_FROM="StudyMate <noreply@таны-домэйн.mn>" APP_URL=https://<таны-домэйн> CRON_SECRET=<санамсаргүй-урт-тэмдэгт>
   supabase functions deploy send-reminders --no-verify-jwt
   ```
3. `supabase/cron.sql`-ийн `<PROJECT_REF>`, `<CRON_SECRET>`-ийг солиод SQL Editor дээр ажиллуулна — 5 минут тутам шалгана.

## Утсанд суулгах (PWA)
- **Android (Chrome):** цэс → «Апп суулгах».
- **iPhone (Safari):** Хуваалцах → «Home Screen-д нэмэх». iOS 16.4+ дээр нүүр дэлгэцээс нээсэн үед мэдэгдэл ажиллана.

---

## Төслийн бүтэц
```
src/
  app/
    login/                 нэвтрэх, бүртгүүлэх
    auth/callback/         OAuth / и-мэйл баталгаажуулалтын буцах хаяг
    (app)/                 нэвтэрсэн хэрэглэгчийн хэсэг (Shell layout)
      today/ schedule/ tasks/ calendar/ notes/ notes/[id]/
      focus/ progress/ groups/ groups/[id]/ settings/ admin/ search/
    api/account/delete/    бүртгэл устгах (service role)
  components/              Shell, TaskForm, TaskRow, BlockEditor, ReminderPoller, ui
  lib/                     supabase клиент, төрөл, огноо, .ics, theme, туслах функц
supabase/
  migrations/0001_init.sql өгөгдлийн сангийн бүрэн схем + RLS
  functions/send-reminders и-мэйл сануулгын Edge Function
  cron.sql                 5 минут тутмын хуваарь
public/                    manifest, icon, service worker
```

## Аюулгүй байдал
- Бүх хүснэгтэд **Row Level Security** — хэрэглэгч зөвхөн өөрийн өгөгдлөө, бүлгийн гишүүд зөвхөн тухайн бүлгийнхээ ажлыг харна.
- Энгийн хэрэглэгч өөрийн `role`, `plan`, `suspended` талбарыг өөрчилж чадахгүй (триггерээр хамгаалсан).
- Үнэгүй багцад 3 хүртэл бүлэг (`create_group`, `join_group` функц дотор шалгана).
- Service role түлхүүр зөвхөн сервер талын `api/account/delete`-д хэрэглэгдэнэ.

## Хөгжүүлэх санаа
- QPay-ээр Premium багц
- Web Push (VAPID) — апп хаалттай үед ч утсанд push мэдэгдэл (`public/sw.js`-д `push` бэлэн)
- Бүлгийн тэмдэглэлийг олон хүн зэрэг засах (одоогоор сүүлд хадгалсан нь үлдэнэ)
