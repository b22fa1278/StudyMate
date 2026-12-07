import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
      <div className="font-display text-6xl font-bold text-accent">404</div>
      <h1 className="h1">Хуудас олдсонгүй</h1>
      <p className="text-soft">Хаяг буруу эсвэл хуудас устгагдсан байж магадгүй.</p>
      <Link href="/today" className="btn btn-primary mt-2">
        Нүүр рүү буцах
      </Link>
    </main>
  );
}
