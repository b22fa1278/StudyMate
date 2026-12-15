# StudyMate — оюутны суралцах төлөвлөгч

Хичээлийн хуваарь, хийх ажил, сануулга, Notion шиг тэмдэглэл, **давтлагын карт**, **ачааллын зураг**, Pomodoro, ахицын тайлан, бүлгийн хамтын ажлыг нэг дор, **монгол хэл дээр** багтаасан вэб апп (PWA — утсанд апп шиг суулгана). Premium багцыг **QPay**-ээр төлнө.

**Технологи:** Next.js 14 (App Router, TypeScript, React 18) · Tailwind CSS · Supabase (Postgres, Auth, RLS, Storage, Realtime, Edge Functions) · QPay v2 · Vercel

**Асуудал:** Оюутны deadline, хуваарь, тэмдэглэл олон апп, чат, цаасанд тарсан байдаг тул хугацаа хоцрох, шалгалтын өмнө нэг дор бөөгнөрөх, уншсанаа мартах асуудал гардаг.
**Шийдэл:** Бүгдийг нэг дор цуглуулж, (1) ачаалал бөөгнөрөх 7 хоногийг урьдчилан анхааруулж, (2) тэмдэглэлээс автоматаар давтлагын карт хийж Leitner аргаар давтуулна.

**Баримт бичиг:** [ERD](docs/erd.png) · [Хэрэглэгчийн урсгал](docs/user-flow.png) · [Төлбөрийн урсгал](docs/payment-flow.png) · [Хамгаалалт-1 бэлтгэл](docs/HAMGAALALT-1.md) · [Хамгаалалт-2 бэлтгэл](docs/HAMGAALALT-2.md)

**Хэрэглэгчийн төрөл:** Зочин (нүүр, загварын сан, үнэ — хайх/шүүх/эрэмбэлэх/хуудаслах) · Хэрэглэгч (бүх боломж, QPay-ээр Premium авах, захиалгын түүх) · Админ (захиалга, орлого, хэрэглэгч, багц, загвар, график статистик)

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
| Давтлага ⭐ | «Нэр томьёо :: тайлбар» мөрийг нэг товчоор карт болгоно, Leitner 5 хайрцаг (1·2·4·8·16 өдөр), карт эргүүлэх, гарын товч | Онцгой |
| Ачааллын зураг ⭐ | Ирэх 8 долоо хоногийн ажлыг жинлэж (шалгалт 3, даалгавар 2, хувийн 1) өнгөөр харуулж, хэт ачаалалтай 7 хоногийг анхааруулна | Онцгой |
| Мэйт ⭐ | Нэвтрэх хуудсанд картын цаанаас шагайдаг дүрс: нүдээрээ хулгана дагана, нууц үг бичихэд нүдээ далдална, нэвтрэхэд баярлана | UI/UX |
| Хуанли · 7 хоног ⭐ | «Сар / 7 хоног» харагдац: өдөр бүрд семестрийн хичээл + хугацаатай ажил өнгөт карт хэлбэрээр, карт дээр дарж дуусгана | Онцгой |
| Дэлгэцийн зураг ⭐ | 7 хоногийн хуваарь, өнөөдрийн ажлыг утас (iPhone/Android) эсвэл компьютерын дэлгэцийн зураг (PNG) болгож татна, өөрийн зургаа дэвсгэр болгож болно | Онцгой |
| Тэмдэглэл · Дэвтэр ⭐ | «Жагсаалт / Дэвтэр»: хичээл бүр шилэн хавтас доторх өнгөт карт, дарахад тухайн хичээлийн тэмдэглэл, карт, даалгавар нэг дэвтэрт | Онцгой |
| Баярын загвар ⭐ | 12/1–1/10-нд цэсэнд «Шинэ жил ирж байна» карт гарна: асаахад ногоон-алтлаг өнгө, цас, гэрлэн чимэглэл, малгайтай Мэйт | UI/UX |
| Багц ба төлбөр | QPay нэхэмжлэх (QR + банкны апп), webhook-оор «Хүлээгдэж буй» → «Төлөгдсөн», Realtime-аар шууд шинэчлэгдэнэ, захиалгын түүх | Төлбөр |
| Зочны хэсэг | Нүүр хуудас, загварын сан (нэр/тайлбараар хайх, ангилал, Үнэгүй/Premium, огноо/нэр/түгээмэлээр эрэмбэлэх, хуудаслах), үнийн хуудас | Хайлт |
| Зураг | Профайл зураг, загварын нүүр зураг — Supabase Storage, урьдчилан харах, JPG/PNG/WEBP, 2–3MB хязгаар | Storage |
| Нууц үг сэргээх | И-мэйлээр холбоос → шинэ нууц үг (8+ тэмдэгт, үсэг + тоо) | Auth |
| Админ | Орлого, шинэ хэрэглэгчийн 30 өдрийн график, захиалгын төлөв, захиалга (шүүх, хуудаслах), багцын үнэ засах, хэрэглэгч түдгэлзүүлэх, санал хүсэлт, мэдэгдэл, загвар (ангилал, Premium, нүүр зураг) | FR-30 – FR-34 |

---

## Ажиллуулах заавар

### 1. Шаардлага
- Node.js 18.18+ (20 LTS зөвлөнө)
- Үнэгүй [Supabase](https://supabase.com) бүртгэл

### 2. Supabase төсөл үүсгэх
1. supabase.com → **New project** (бүс: Singapore эсвэл Tokyo — Монголд хамгийн ойр).
2. **SQL Editor** → дараах 3 файлыг **дарааллаар нь** бүтнээр хуулж **Run**:
   1. `supabase/migrations/0001_init.sql` — үндсэн хүснэгт, RLS, триггер, функц
   2. `supabase/migrations/0002_payments_catalog_storage.sql` — багц/захиалга/төлбөр, загварын каталог, давтлагын карт, Storage bucket + бодлого, админы статистик
   3. `supabase/migrations/0003_class_periods.sql` — хэрэглэгч өөрийн сургуулийн хичээлийн цагийг (1-р цаг, 2-р цаг…) тохируулах

   Нийт 17 хүснэгт (бүгдэд RLS). 0002, 0003-ыг дахин ажиллуулахад алдаа гарахгүй.
3. **Authentication → URL Configuration**:
   - Site URL: `http://localhost:3000` (deploy хийсний дараа Vercel хаягаа)
   - Redirect URLs: `http://localhost:3000/auth/callback`, `https://<таны-домэйн>/auth/callback`
4. (Сонголтоор) Google-ээр нэвтрэх: **Authentication → Providers → Google** → Google Cloud Console-оос авсан Client ID/Secret оруулна. Google талд redirect URI: `https://<PROJECT_REF>.supabase.co/auth/v1/callback`.
5. (Сонголтоор) Туршилтад и-мэйл баталгаажуулалтыг унтраах: **Authentication → Providers → Email → Confirm email** унтраах.

### 3. Орчны хувьсагч
```bash
cp .env.example .env.local
```
`.env.local`-д Supabase → **Project Settings → API** хэсгээс түлхүүрүүдээ, мөн QPay-ийн тохиргоог оруулна (бүх хувьсагчийн тайлбар `.env.example`-д бий):
```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...   # зөвхөн сервер талд — хэзээ ч олон нийтэд бүү гарга
APP_URL=http://localhost:3000
PAYMENT_PROVIDER=botxon         # жинхэнэ QPay; хоосон бол доорх sandbox
BOTXON_GATEWAY_URL=https://botxon.chat
BOTXON_GATEWAY_KEY=gw_live_...  # зөвхөн сервер талд
BOTXON_WEBHOOK_SECRET=whsec_... # зөвхөн сервер талд
QPAY_BASE_URL=https://merchant-sandbox.qpay.mn
QPAY_USERNAME=TEST_MERCHANT
QPAY_PASSWORD=123456
QPAY_INVOICE_CODE=TEST_INVOICE
QPAY_MOCK=false
```
`.env.local` нь `.gitignore`-д орсон тул GitHub руу явахгүй.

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

## Төлбөр (QPay) туршиж үзэх заавар

Төлбөрийн систем гурван горимтой, `PAYMENT_PROVIDER` болон `QPAY_MOCK`-оор сонгоно:

| Горим | Тохиргоо | Мөнгө |
| --- | --- | --- |
| **Жинхэнэ QPay (Botxon)** | `PAYMENT_PROVIDER=botxon` + `BOTXON_GATEWAY_KEY`, `BOTXON_WEBHOOK_SECRET` | Өөрийн банкны данс руу шууд орно |
| QPay sandbox | `PAYMENT_PROVIDER` хоосон, `QPAY_MOCK=false` | Шилжихгүй (туршилтын орчин) |
| Туршилтын банк | `QPAY_MOCK=true` | Шилжихгүй, `/pay/mock/<id>` хуудсаар төлнө |

**Production (Botxon) дээр туршиж үзэх:**
1. Туршилтын хэрэглэгчээр нэвтэрнэ → **Багц ба төлбөр** → «QPay-ээр төлөх».
2. QR кодыг банкны апп-аараа уншуулна (утсан дээр банкны товчоор шууд нээж болно) → төлнө.
3. Botxon `POST /api/payments/botxon/webhook` руу мэдэгдэл илгээнэ → сервер гарын үсгийг HMAC SHA-256-аар шалгаж, Botxon-оос төлбөрийн төлвийг дахин асууж, дүнг тулгана → захиалга «Төлөгдсөн», Premium идэвхжинэ. Цонх Realtime-аар өөрөө шинэчлэгдэнэ.
4. Webhook алдагдвал цонх 12 секунд тутам `/api/payments/check`-ээр нөөцөөр шалгана. «Шалгах» товчоор гараар ч шалгаж болно.

Жинхэнэ мөнгө шилжих тул туршихдаа админ самбараас багцын үнийг бага (жишээ нь 100₮) болгож болно.
Botxon-д бүртгүүлэхдээ webhook хаягийг `https://<домэйн>/api/payments/botxon/webhook` гэж өгнө.

## Туршилтын эрх (хамгаалалтад)
| Эрх | И-мэйл | Нууц үг |
|---|---|---|
| Админ | `admin@studymate.test` (бүртгүүлээд дээрх SQL-ээр админ болгоно) | хамгаалалтын өмнө тохируулна |
| Энгийн хэрэглэгч | `student@studymate.test` | хамгаалалтын өмнө тохируулна |

> Хамгаалалтын өмнө: 2 эрхээ үүсгэж, хичээл 3–4, ажил 8–10 (зарим нь шалгалт, нэг 7 хоногт бөөгнөрсөн), тэмдэглэл «::» мөртэй 1–2, карт 10+ оруулна. Ингэвэл ачааллын зураг, давтлага бодит өгөгдөлтэй харагдана.

## Deploy (Vercel)
1. Кодоо GitHub руу push хийнэ.
2. [vercel.com](https://vercel.com) → **Add New Project** → репо сонгоно (Framework: Next.js автоматаар танина).
3. **Environment Variables**-д `.env.example`-ийн бүх хувьсагчийг оруулна (`APP_URL=https://таны-домэйн.mn`) → **Deploy**.
4. **Өөрийн домэйн:** Vercel → Project → Settings → **Domains** → домэйнээ нэмнэ → домэйн бүртгэгчийн DNS-д Vercel-ийн заасан `A` (`76.76.21.21`) эсвэл `CNAME` (`cname.vercel-dns.com`) бичлэгийг нэмнэ. HTTPS сертификат автоматаар үүснэ.
5. Supabase → Authentication → URL Configuration: Site URL-ийг домэйнээрээ, Redirect URLs-д `https://таны-домэйн.mn/auth/callback`-ийг нэмнэ.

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
  middleware.ts            нэвтрээгүй хэрэглэгчийг /login руу шилжүүлэх (route хамгаалалт)
  app/
    login/                 нэвтрэх, бүртгүүлэх
    auth/callback/         OAuth / и-мэйл баталгаажуулалтын буцах хаяг
    (app)/                 нэвтэрсэн хэрэглэгчийн хэсэг (Shell layout)
      today/ schedule/ tasks/ calendar/ notes/ notes/[id]/
      focus/ progress/ groups/ groups/[id]/ settings/ admin/ search/
    api/account/delete/    бүртгэл устгах (service role)
    api/payments/          create · check · qpay/callback (webhook) · mock/pay
    (public)/              зочны хэсэг: нүүр, templates/, templates/[id], pricing
    (app)/billing/         багц ба төлбөр, QPay checkout
    (app)/review/          давтлагын карт (Leitner)
    pay/mock/[id]/         туршилтын банк (QPAY_MOCK=true)
    reset-password/        шинэ нууц үг
  components/              Shell, TaskForm, TaskRow, BlockEditor, ReminderPoller, ui,
                           WorkloadHeatmap, ImageUpload, charts, BlocksView
  lib/                     supabase клиент, төрөл, огноо, .ics, theme, qpay.ts, payments.ts, flashcards.ts
supabase/
  migrations/0001_init.sql өгөгдлийн сангийн бүрэн схем + RLS
  migrations/0002_…sql     төлбөр, каталог, давтлага, Storage, админ статистик
  migrations/0003_…sql     хичээлийн цагийн тохиргоо (class_periods)
  functions/send-reminders и-мэйл сануулгын Edge Function
  cron.sql                 5 минут тутмын хуваарь
public/                    manifest, icon, service worker
```

## Аюулгүй байдал
- Бүх хүснэгтэд **Row Level Security** — хэрэглэгч зөвхөн өөрийн өгөгдлөө, бүлгийн гишүүд зөвхөн тухайн бүлгийнхээ ажлыг харна.
- **Төлбөр:** `orders`, `payments`-ийг клиент нэмж/засаж чадахгүй (зөвхөн service_role). Үнийг клиентээс бус `plans` хүснэгтээс авна. Webhook-д шууд итгэхгүй — QPay-ээс дахин шалгана. `callback_token` баганыг хөтөч уншиж чадахгүй (баганын эрх). `mark_payment_paid()`-г зөвхөн сервер дуудна.
- **Premium:** `premium_until`-ийг хэрэглэгч өөрчилж чадахгүй (триггер). Карт 50, бүлэг 3-ын хязгаарыг серверт (триггер, функц) шалгана.
- **Storage:** `avatars/<user_id>/…` — хэрэглэгч зөвхөн өөрийн хавтас руу бичнэ; `template-covers` — зөвхөн админ. Хэмжээ, төрлийн хязгаар bucket дээр ч, клиент дээр ч бий.
- **Premium загвар:** агуулгыг (blocks) RLS хамгаална; зочин нэр, тайлбарыг нь л `search_templates()`-ээр харна.
- Энгийн хэрэглэгч өөрийн `role`, `plan`, `suspended` талбарыг өөрчилж чадахгүй (триггерээр хамгаалсан).
- Үнэгүй багцад 3 хүртэл бүлэг (`create_group`, `join_group` функц дотор шалгана).
- Service role түлхүүр зөвхөн сервер талын `api/account/delete`-д хэрэглэгдэнэ.

## Хөгжүүлэх санаа
- Web Push (VAPID) — апп хаалттай үед ч утсанд push мэдэгдэл (`public/sw.js`-д `push` бэлэн)
- Бүлгийн тэмдэглэлийг олон хүн зэрэг засах (одоогоор сүүлд хадгалсан нь үлдэнэ)
