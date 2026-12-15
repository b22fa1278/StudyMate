# Хамгаалалт-2 бэлтгэл — StudyMate

## 1. Үнэлгээний матрицтай тулгалт (15 оноо)

| Үзүүлэлт | Оноо | Кодонд хаана | Таны хийх зүйл |
|---|---|---|---|
| Бүрэн ажиллагаа | 3 | Бүх хуудас: validation (карт, багц, нууц үг, зураг, загвар), ачаалж буй (Spinner, skeleton), хоосон (Empty), алдааны төлөв + «Дахин оролдох», toast | Production дээр бүх урсгалыг нэг бүрчлэн шалгах |
| Төлбөрийн систем | 3 | `api/payments/*`, `lib/botxon.ts`, `lib/qpay.ts`, `lib/payments.ts`, `mark_payment_paid()` | Жинхэнэ QPay (Botxon), demo-д эхнээс нь дуустал үзүүлэх (§3) |
| Байршуулалт ба домэйн | 2 | `.env.example`, README «Deploy» | Vercel + HTTPS: https://study-mate-ismd.vercel.app (өөрийн домэйн холбоогүй, Vercel-ийн дэд домэйн) |
| UI/UX ба дизайн | 2 | Нэгдсэн өнгө/фонт/зай (globals.css), responsive, хөдөлгөөн | Утас, таблет, компьютер дээр шалгах |
| Асуудал шийдвэрлэлт | 1 | Давтлагын карт + Ачааллын зураг | PPT-д «бусдаас ялгарах» гэж тусгах |
| Илтгэл ба цаг | 1 | — | 10 минутад багтааж давтах |
| Кодын асуулт | 3 | Төлбөр, RLS, байршуулалт (§4) | §4-ийн асуултуудыг өөрөө тайлбарлаж чаддаг болох |

**Заавал хэрэгжүүлэх боломжууд (удирдамж §04):**

| Шаардлага | Төлөв |
|---|---|
| Бүртгүүлэх, нэвтрэх, гарах, **нууц үг сэргээх** | ✅ (сэргээх — шинэ) |
| Хэрэглэгч/админ эрх, хамгаалалттай хуудас | ✅ middleware + `(app)/layout` + админ хуудас |
| 6+ хүснэгт, PK/FK, 1:N, N:M, ERD | ✅ 18 хүснэгт; N:M = `group_members`; ERD доор §5 |
| CRUD + validation + устгахын өмнө баталгаажуулалт | ✅ |
| Зураг Storage-д, урьдчилан харах, хэмжээ/төрлийн хязгаар | ✅ профайл зураг, загварын нүүр зураг |
| Төлбөр + webhook «Хүлээгдэж буй» → «Төлөгдсөн» | ✅ жинхэнэ QPay, Botxon webhook + HMAC |
| Нэр, ангилал, үнэ, огноогоор хайх/шүүх/эрэмбэлэх/хуудаслах, «олдсонгүй» мэдэгдэл | ✅ `/templates` (зочинд нээлттэй) |
| Админ самбар: захиалга, орлого, хэрэглэгчийн статистик график + хүснэгтээр | ✅ |
| Responsive, loading/empty/error, toast | ✅ |
| Бүх хүснэгтэд RLS, .env, service_role frontend-д байхгүй | ✅ `SUPABASE_SERVICE_ROLE_KEY` зөвхөн `lib/supabase/server.ts`-д |
| Vercel + HTTPS | ✅ study-mate-ismd.vercel.app, main-д merge хийхэд автоматаар |

## 2. Бичлэгийн өмнөх бэлтгэл

Хамгаалалт-2-ыг дэлгэцийн бичлэгээр илгээнэ. Бүтэн текст: бичлэгийн заавар ба `Bichlegiin-tekst.txt`.

1. Админ эрхтэй эрхээр (README «Өөрийгөө админ болгох») нэвтэрч, **Админ → Багц**-аас Premium-ийн үнийг demo-д 100₮ болгох.
2. Өөрийн эрх дээр бодит мэт өгөгдөл: 3–4 хичээл, 6–8 ажил (1–2 шалгалт), «Асуулт :: Хариулт» мөртэй 2 тэмдэглэл.
3. Хөтчийн табууд: слайд · сайт (Incognito, нэвтрээгүй) · сайт (админ) · Supabase Table Editor → `orders` · Vercel Logs.
4. `.env.local`, Vercel-ийн Environment Variables хуудас, дансны дугаар, утасны дэлгэц бичлэгт **харагдахгүй**.
5. Багшид туршилтын эрх заавал өгөх шаардлагагүй: сайт дээр өөрөө бүртгүүлж үзэх боломжтой. Админ эрх хэрэгтэй бол Teams-ээр өгнө (нээлттэй репод нууц үг бичихгүй).

**Production шалгах жагсаалт:**
- [ ] Нэвтрээгүй үед `/`, `/templates`, `/templates/<id>`, `/pricing` нээгдэнэ; `/today` → `/login` руу шилжинэ
- [ ] Каталог: хайх, ангилал, Үнэгүй/Premium, эрэмбэ, хуудас (10+ загвар нэмж шалгах), «олдсонгүй»
- [ ] «Мартсан?» → и-мэйл ирнэ → холбоос → `/reset-password` → шинэ нууц үг
- [ ] Тохиргоо → профайл зураг: 3MB файл → алдаа; PDF → алдаа; зөв зураг → урьдчилан харах → хадгалах
- [ ] Багц → «QPay-ээр төлөх» → цонхонд «Төлбөрийн систем: QPay (жинхэнэ)» → утсаар төлөх → цонх өөрөө «Төлөгдсөн» болно, Premium идэвхжинэ
- [ ] Vercel Logs: `POST /api/payments/botxon/webhook` → 200 (401 бол `BOTXON_WEBHOOK_SECRET` буруу)
- [ ] Тэмдэглэлд `Инфляци :: Үнийн түвшин өсөх` → «Карт үүсгэх» → Давтлага → давтах
- [ ] Үнэгүй хэрэглэгч 51 дэх карт → хязгаарын мессеж
- [ ] Өнөөдөр хуудсанд ачааллын зураг, нэг 7 хоногт 3+ шалгалт → улаан анхааруулга
- [ ] Админ: график, захиалга шүүх/хуудаслах, багцын үнэ өөрчлөх, загварт Premium + нүүр зураг
- [ ] Утсан дээр (≤ 400px) бүх шинэ хуудас эвдрэлгүй

## 3. Demo скрипт (≈4 минут, study-mate-ismd.vercel.app)

1. **(40 сек) Зочин (Incognito):** HTTPS цоож → Загварын сан → «exam» хайх → Premium шүүх → эрэмбэ, хуудас → байхгүй үг → «олдсонгүй» → `/today` бичихэд `/login` руу шилжинэ.
2. **(60 сек) Онцгой боломж:** Өнөөдөр: ачааллын зураг → Тэмдэглэлээс «Карт үүсгэх» → Давтлага → Тохиргоо: буруу файл → алдаа, зөв зураг → урьдчилан харах.
3. **(90 сек) Төлбөр:** Багц ба төлбөр → «QPay-ээр төлөх» → QR, «Хүлээгдэж буй», «Төлбөрийн систем: QPay (жинхэнэ)» → Supabase `orders` = pending → утсаар 100₮ төлөх → **цонх өөрөө «Төлөгдсөн»** → `orders` = paid, `payments.paid_at` → Vercel Logs-д webhook 200.
4. **(40 сек) Админ:** орлогын график, «Төлөгдсөн» захиалга, төлвөөр шүүх, багцын үнэ.

![Төлбөрийн урсгал](payment-flow.png)

```
Хэрэглэгч ─(1) «QPay-ээр төлөх»─▶ /api/payments/create ─(3) нэхэмжлэх─▶ Botxon
    ▲                                │ (2) orders: pending                 │ (4) QR
    │                                │     payments: invoice_id            ▼
    │ (9) Realtime: orders = paid    │                          (5) банкаар төлөх → миний данс
 Хөтөч ◀── Supabase ◀─(8) mark_payment_paid()─ /api/payments/botxon/webhook ◀─(6) X-Botxon-Signature
                                    └─(7) гарын үсэг, orderRef, Botxon GET /invoices/{id}-ээр дүнг тулгана
 Нөөц: webhook ирээгүй бол цонх 12 сек тутам /api/payments/check
```

## 4. Гарч болох кодын асуулт (төлбөр, RLS, байршуулалт)

**«Webhook-ийг хэн нэгэн хуурамчаар дуудвал яах вэ?»**
`api/payments/botxon/webhook/route.ts`. Botxon хүсэлт бүрт `X-Botxon-Signature: sha256=<hmac>` толгой илгээдэг. `verifyBotxonSignature()` (`lib/botxon.ts`) raw body-г `BOTXON_WEBHOOK_SECRET`-ээр дахин HMAC SHA-256 тооцож, `timingSafeEqual`-аар тулгана. Таарахгүй бол 401. Гарын үсэг зөв байсан ч `verifyAndSettle()` (`lib/payments.ts`) Botxon-оос `GET /invoices/{id}`-ээр төлөвийг дахин асууж, дүнг тулгана.

**«Webhook ирэхгүй бол яах вэ?»**
Botxon webhook-ийг нэг л удаа илгээж, 8 секундэд 2xx хүлээдэг. Тиймээс route алдаа гарсан ч 200 буцаана, хөтөч 12 секунд тутам `/api/payments/check`-ээр ижил `verifyAndSettle()`-ийг дууддаг.

**«Мөнгө хаашаа орж байна?»**
Botxon-д бүртгүүлсэн миний банкны данс руу шууд. Апп мөнгөтэй харьцдаггүй, зөвхөн нэхэмжлэх үүсгэж, төлөвийг шалгадаг.

**«Хэрэглэгч үнээ өөрчилж ₮1 төлж чадах уу?»**
Үгүй. `api/payments/create` үнийг клиентээс авдаггүй, `plans` хүснэгтээс авна. `orders` хүснэгтэд клиент INSERT хийх RLS бодлого байхгүй (зөвхөн service_role). Мөн `paidAmount < amount` бол баталгаажуулахгүй.

**«Webhook 2 удаа ирвэл Premium 2 удаа сунгагдах уу?»**
Үгүй. `mark_payment_paid()` нь `where status = 'pending'` нөхцөлтэй update хийдэг. Хоёр дахь удаад мөр олдохгүй тул `false` буцаана (idempotent).

**«Яагаад гурван update-ийг нэг SQL функцэд хийсэн бэ?»**
Нэг транзакц болохын тулд. Төлбөр «paid» болчихоод захиалга шинэчлэгдэхгүй үлдэх хагас төлөв үүсэхгүй.

**«service_role түлхүүр хаана байна, яагаад frontend-д болохгүй вэ?»**
Зөвхөн `lib/supabase/server.ts`-ийн `createServiceClient()`-д, `NEXT_PUBLIC_` угтваргүй env-ээс уншина. Энэ түлхүүр RLS-ийг бүрэн тойрдог тул хөтөч рүү гарвал хэн ч бүх өгөгдлийг уншиж, засаж чадна.

**«RLS-ээр хэрэглэгч зөвхөн өөрийн захиалгаа хардаг нь хаана бичигдсэн бэ?»**
0002 миграцийн `"orders: өөрийн эсвэл админ харна"`: `using (user_id = auth.uid() or is_admin())`.

**«callback_token-ийг хэрэглэгч өөрийн төлбөрөөс уншиж чадах уу?»** (QPay шууд холболтын горимд ашиглагдана)
Үгүй. `revoke select on payments` хийгээд зөвхөн зарим баганад `grant select (…)` өгсөн. `callback_token` тэр жагсаалтад ороогүй.

**«Premium загварын агуулгыг зочин яаж харж чадахгүй байна?»**
`note_templates`-ийн RLS: `not is_premium or has_premium() or is_admin()`. Каталог `search_templates()` нь `security definer` боловч `blocks` баганыг буцаадаггүй.

**«Leitner хэрхэн ажилладаг вэ?»**
`review_card()`: зөв бол `box + 1` (дээд тал нь 5), буруу бол 1. Дараагийн огноо `now() + 2^(box-1)` өдөр, өөрөөр хэлбэл 1, 2, 4, 8, 16 өдөр.

**«Localhost дээр webhook яагаад ирэхгүй вэ?»**
Botxon-ий сервер интернэтээс `localhost` руу хандаж чадахгүй. Webhook хаягийг Botxon-д бүртгүүлэхдээ production хаяг (`https://study-mate-ismd.vercel.app/api/payments/botxon/webhook`) өгсөн. Local дээр нөөц шалгалт (`/api/payments/check`) ажиллана.

**«Төлбөрийн систем хэдэн горимтой вэ?»**
`PAYMENT_PROVIDER=botxon` → жинхэнэ QPay. `QPAY_MOCK=true` → туршилтын банк (local хөгжүүлэлтэд). Аль аль нь биш бол QPay sandbox. Ашиглаж буй горим төлбөрийн цонхонд «Төлбөрийн систем: …» гэж харагдана.

**«HTTPS-ийг яаж авсан бэ?»**
Vercel `*.vercel.app` хаягт сертификатыг автоматаар олгодог. Supabase Auth-ийн Site URL ба Redirect URL-ийг production хаяг руу заасан.

**«Env хувьсагч өөрчилсний дараа юу хийх вэ?»**
Vercel дээр Redeploy хийнэ. `NEXT_PUBLIC_*` хувьсагчууд build хийх үед кодонд шигтгэгддэг. Нууц хувьсагчдыг (service_role, `BOTXON_*`) Sensitive горимд хадгалсан тул Vercel дээр ч дахин харагддаггүй.

## 5. ERD (PPT-д ашиглах)

```mermaid
erDiagram
  auth_users ||--|| profiles : "1:1"
  profiles ||--o{ courses : ""
  courses ||--o{ schedule_slots : ""
  courses ||--o{ tasks : ""
  profiles ||--o{ notes : ""
  courses ||--o{ notes : ""
  groups ||--o{ group_members : ""
  profiles ||--o{ group_members : "N:M"
  groups ||--o{ group_tasks : ""
  groups ||--o{ notes : "хуваалцсан"
  tasks ||--o{ reminders : ""
  group_tasks ||--o{ reminders : ""
  profiles ||--o{ focus_sessions : ""
  profiles ||--o{ feedback : ""
  plans ||--o{ orders : ""
  profiles ||--o{ orders : ""
  orders ||--o{ payments : ""
  profiles ||--o{ flashcards : ""
  courses ||--o{ flashcards : ""
  notes ||--o{ flashcards : ""
  flashcards ||--o{ card_reviews : ""
  note_templates }o--|| note_templates : "ангилал, Premium"
  announcements }o--|| profiles : "админ"
```
Шинэ хүснэгтүүд: `plans`, `orders`, `payments`, `flashcards`, `card_reviews`. Нийт 18 хүснэгт.

## 6. Git түүх

Өөрчлөлтүүдийг салбар бүрт хийж, Pull request-ээр main-д нэгтгэсэн: #1 `defense-2` (Хамгаалалт-2-ын боломжууд), #2 `defense-1` (middleware засвар, ERD), #3 `botxon-payment` (жинхэнэ QPay), #4 `payment-diagnostics` (төлбөрийн системийг цонхонд харуулах). Main өөрчлөгдөх бүрт Vercel production-ийг автоматаар шинэчилнэ.

Хамгаалалтаас өмнө PR бүрийн «Files changed»-ийг нээж, өөрчлөгдсөн мөрүүдийг өөрийн үгээр тайлбарлаж чаддаг болоорой.
