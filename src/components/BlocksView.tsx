import type { Block } from '@/lib/types';

/** Тэмдэглэлийн блокуудыг зөвхөн унших горимоор зурна (загварын урьдчилсан харагдац). */
export default function BlocksView({ blocks }: { blocks: Block[] }) {
  return (
    <div className="flex flex-col gap-1.5">
      {blocks.map((b) => {
        const text = b.text || <span className="text-muted">…</span>;
        switch (b.type) {
          case 'h1':
            return <h2 key={b.id} className="mt-2 font-display text-xl font-bold text-head">{text}</h2>;
          case 'h2':
            return <h3 key={b.id} className="mt-2 text-base font-semibold text-head">{text}</h3>;
          case 'bullet':
            return <p key={b.id} className="flex gap-2 text-sm text-text"><span aria-hidden="true" className="text-muted">•</span>{text}</p>;
          case 'todo':
            return <p key={b.id} className="flex items-center gap-2 text-sm text-text"><span aria-hidden="true" className="h-3.5 w-3.5 rounded border border-fieldline" />{text}</p>;
          case 'quote':
            return <blockquote key={b.id} className="border-l-2 border-accent pl-3 text-sm italic text-soft">{text}</blockquote>;
          default:
            return <p key={b.id} className="text-sm text-text">{text}</p>;
        }
      })}
    </div>
  );
}
