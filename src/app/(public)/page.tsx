import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, Bell, CalendarDays, Flame, Layers, NotebookPen, Users } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { formatMnt } from '@/lib/format';
import type { Plan } from '@/lib/types';

const FEATURES = [
  { icon: Layers, title: 'Давтлагын карт', text: 'Тэмдэглэлээ нэг товчоор карт болгож, Leitner аргаар өдөр бүр давтана. Мартах гэж буй зүйлээ л харна.', tag: 'Шинэ' },
  { icon: Flame, title: 'Ачааллын зураг', text: 'Ирэх 8 долоо хоногийн deadline-уудыг өнгөөр харж, хэт ачаалалтай 7 хоногт эртнээс бэлдэнэ.', tag: 'Шинэ' },
  { icon: CalendarDays, title: 'Хуваарь ба хуанли', text: 'Хичээлийн хуваарь, шалгалт, даалгавар нэг хуанлид. Google/Apple Calendar руу экспортлоно.' },
  { icon: Bell, title: 'Ухаалаг сануулга', text: 'Хугацаанаас 7 хоног … 15 минутын өмнө утас, хөтөч, и-мэйлээр сануулна.' },
  { icon: NotebookPen, title: 'Notion шиг тэмдэглэл', text: '«/» цэс, гарчиг, жагсаалт, хийх ажил. Бэлэн загвараас эхэлнэ.' },
  { icon: Users, title: 'Багийн бие даалт', text: 'Урилгын кодоор нэгдэж, канбан самбар дээр ажлаа хуваарилж, шууд шинэчлэгдэнэ.' },
];

// Нүүрний «ачааллын зураг»-ын жишээ өгөгдөл (8 долоо хоног)
const DEMO_LOAD = [1, 2, 1, 3, 5, 2, 4, 6];

export default async function Landing() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect('/today');

  const [{ data: plans }, { data: tpl }] = await Promise.all([
    supabase.from('plans').select('*').eq('active', true).order('sort'),
    supabase.rpc('search_templates', { p_page_size: 1 }),
  ]);
  const cheapest = (plans as Plan[] | null)?.[0];
  const templateCount = (tpl as { total_count: number }[] | null)?.[0]?.total_count ?? 0;

  return (
    <>
      <section className="relative overflow-hidden px-5 pb-16 pt-14 sm:px-10 lg:pt-20">
        <div aria-hidden="true" className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[880px] -translate-x-1/2 rounded-full opacity-60 blur-3xl" style={{ background: 'radial-gradient(closest-side, var(--accent-soft), transparent)' }} />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
          <div className="anim-rise">
            <span className="chip chip-on mb-5 inline-flex">Оюутанд зориулсан · монгол хэл дээр</span>
            <h1 className="font-display text-4xl font-extrabold leading-[1.1] text-head sm:text-5xl">
              Хичээлээ төлөвлө.
              <br />
              <span className="text-accent">Цээжлэх</span>ээ давт.
              <br />
              Хугацаандаа амжуул.
            </h1>
            <p className="mt-5 max-w-lg text-lg text-soft">
              StudyMate нь хуваарь, ажил, сануулга, тэмдэглэлийг нэг дор цуглуулаад, тэмдэглэлээс чинь давтлагын карт хийж, ачаалал ихтэй 7 хоногийг урьдчилан анхааруулдаг.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/login?mode=signup" className="btn btn-primary h-11 px-6 text-base">
                Үнэгүй эхлэх <ArrowRight size={17} />
              </Link>
              <Link href="/templates" className="btn btn-outline h-11 px-6 text-base">
                Загварын сан үзэх
              </Link>
            </div>
            <p className="mt-4 text-sm text-muted">Бүртгэлгүйгээр {templateCount} загварыг үзэж болно · Premium {cheapest ? `${formatMnt(cheapest.price)}-өөс` : ''}</p>
          </div>

          {/* Апп-ын жижиг дүрслэл: давтлагын карт + ачааллын зураг */}
          <div className="relative mx-auto w-full max-w-md" aria-hidden="true">
            <div className="card anim-rise rotate-[-2deg] p-5 shadow-[var(--shadow)]" style={{ animationDelay: '120ms' }}>
              <div className="mb-3 flex items-center gap-2 text-xs text-muted">
                <span className="h-2 w-2 rounded-full" style={{ background: 'var(--c-violet)' }} /> Микро эдийн засаг · 3-р хайрцаг
              </div>
              <div className="rounded-xl border border-line bg-raised px-5 py-8 text-center">
                <div className="eyebrow mb-2">Асуулт</div>
                <div className="font-display text-xl font-bold text-head">Үнийн мэдрэмж гэж юу вэ?</div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <span className="btn btn-danger h-9 text-xs">Мартсан</span>
                <span className="btn btn-primary h-9 text-xs">Мэдэж байна</span>
              </div>
            </div>
            <div className="card anim-rise absolute -bottom-10 -left-4 w-[78%] rotate-[3deg] p-4 shadow-[var(--shadow)] sm:-left-10" style={{ animationDelay: '260ms' }}>
              <div className="mb-2 text-xs font-semibold text-head">Ачааллын зураг · 8 долоо хоног</div>
              <div className="flex items-end gap-1.5">
                {DEMO_LOAD.map((v, i) => (
                  <span key={i} className="flex-1 rounded-md" style={{ height: 10 + v * 9, background: v >= 5 ? 'var(--danger)' : v >= 3 ? 'var(--warn)' : 'var(--accent)', opacity: 0.35 + v * 0.1 }} />
                ))}
              </div>
              <div className="mt-2 text-[11px] text-danger">8-р 7 хоногт 6 deadline — эрт эхлээрэй</div>
            </div>
          </div>
        </div>
      </section>

      <section className="px-5 py-16 sm:px-10">
        <div className="mx-auto max-w-6xl">
          <h2 className="font-display text-3xl font-bold text-head">Нэг апп — бүх хичээл</h2>
          <p className="mt-2 max-w-2xl text-soft">Олон апп, цаас, чат дундаас deadline хайхаа больё. Оюутны өдөр тутмын асуудлыг нэг дор шийднэ.</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text, tag }) => (
              <div key={title} className="card p-6 transition hover:border-accent-line">
                <div className="mb-4 flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent-soft text-accent">
                    <Icon size={19} aria-hidden="true" />
                  </span>
                  {tag && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-on-accent">{tag}</span>}
                </div>
                <h3 className="section-title">{title}</h3>
                <p className="mt-1.5 text-sm text-muted">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-5 pb-20 sm:px-10">
        <div className="card mx-auto flex max-w-6xl flex-wrap items-center gap-6 border-accent-line bg-hero p-8 sm:p-10">
          <div className="min-w-[240px] flex-1">
            <h2 className="font-display text-2xl font-bold text-head">Энэ улиралд хугацаа хоцрохгүй</h2>
            <p className="mt-1 text-soft">Бүртгүүлэхэд 30 секунд. Үндсэн бүх боломж үнэгүй, Premium-ийг QPay-ээр.</p>
          </div>
          <Link href="/login?mode=signup" className="btn btn-primary h-11 px-6">
            Үнэгүй бүртгүүлэх
          </Link>
          <Link href="/pricing" className="btn btn-outline h-11 px-6">
            Үнэ харах
          </Link>
        </div>
      </section>
    </>
  );
}
