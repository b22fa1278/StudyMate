'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Block, BlockType } from '@/lib/types';

const uid = () => Math.random().toString(36).slice(2, 10);

const TYPES: { type: BlockType; icon: string; label: string; hint: string }[] = [
  { type: 'p', icon: 'T', label: 'Текст', hint: 'Энгийн догол мөр' },
  { type: 'h1', icon: 'H1', label: 'Гарчиг 1', hint: '«# » гэж бичнэ' },
  { type: 'h2', icon: 'H2', label: 'Гарчиг 2', hint: '«## » гэж бичнэ' },
  { type: 'bullet', icon: '•', label: 'Жагсаалт', hint: '«- » гэж бичнэ' },
  { type: 'todo', icon: '☐', label: 'Хийх ажил', hint: '«[] » гэж бичнэ' },
  { type: 'quote', icon: '❝', label: 'Ишлэл', hint: '«> » гэж бичнэ' },
];
const SHORTCUTS: [string, BlockType][] = [
  ['## ', 'h2'],
  ['# ', 'h1'],
  ['- ', 'bullet'],
  ['* ', 'bullet'],
  ['[] ', 'todo'],
  ['> ', 'quote'],
];
const STYLE: Record<BlockType, string> = {
  p: 'text-[15px] leading-7 text-text',
  h1: 'font-display text-2xl font-bold leading-snug text-head mt-3',
  h2: 'text-xl font-semibold leading-snug text-head mt-2',
  bullet: 'text-[15px] leading-7 text-text',
  todo: 'text-[15px] leading-7 text-text',
  quote: 'text-[15px] leading-7 text-soft',
};

const autosize = (el: HTMLTextAreaElement | null) => {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
};

/**
 * Notion шиг блок засварлагч (FR-07): мөр бүр нэг блок.
 * «/» → блокийн цэс, «# », «- », «[] », «> » → товчлол, Enter → шинэ блок, хоосон мөрөнд Backspace → устгах.
 */
export default function BlockEditor({ value, onChange, readOnly }: { value: Block[]; onChange: (b: Block[]) => void; readOnly?: boolean }) {
  const blocks: Block[] = value.length ? value : [{ id: 'b-first', type: 'p', text: '' }];
  const refs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const [focusId, setFocusId] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ id: string; index: number } | null>(null);

  useLayoutEffect(() => {
    Object.values(refs.current).forEach(autosize);
  });

  useEffect(() => {
    if (!focusId) return;
    const el = refs.current[focusId];
    if (el) {
      el.focus();
      const n = el.value.length;
      el.setSelectionRange(n, n);
    }
    setFocusId(null);
  }, [focusId]);

  const update = (id: string, patch: Partial<Block>) => onChange(blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)));

  const insertAfter = (id: string, type: BlockType) => {
    const nb: Block = { id: uid(), type, text: '', ...(type === 'todo' ? { checked: false } : {}) };
    const i = blocks.findIndex((b) => b.id === id);
    const next = [...blocks];
    next.splice(i + 1, 0, nb);
    onChange(next);
    setFocusId(nb.id);
  };

  const remove = (id: string) => {
    if (blocks.length === 1) return;
    const i = blocks.findIndex((b) => b.id === id);
    onChange(blocks.filter((b) => b.id !== id));
    setFocusId(blocks[Math.max(0, i - 1)].id);
  };

  const chooseType = (id: string, type: BlockType) => {
    update(id, { type, ...(type === 'todo' ? { checked: false } : {}) });
    setMenu(null);
    setFocusId(id);
  };

  const onText = (b: Block, text: string) => {
    if (b.text === '' && text === '/') {
      setMenu({ id: b.id, index: 0 });
      return;
    }
    if (menu?.id === b.id) setMenu(null);
    if (b.type === 'p') {
      for (const [prefix, type] of SHORTCUTS) {
        if (text.startsWith(prefix)) {
          update(b.id, { type, text: text.slice(prefix.length), ...(type === 'todo' ? { checked: false } : {}) });
          return;
        }
      }
    }
    update(b.id, { text });
  };

  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>, b: Block, i: number) => {
    if (menu?.id === b.id) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const d = e.key === 'ArrowDown' ? 1 : -1;
        setMenu({ id: b.id, index: (menu.index + d + TYPES.length) % TYPES.length });
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        chooseType(b.id, TYPES[menu.index].type);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setMenu(null);
        return;
      }
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const listy = b.type === 'bullet' || b.type === 'todo';
      if (listy && b.text === '') update(b.id, { type: 'p' });
      else insertAfter(b.id, listy ? b.type : 'p');
    } else if (e.key === 'Backspace' && b.text === '') {
      e.preventDefault();
      if (b.type !== 'p') update(b.id, { type: 'p' });
      else remove(b.id);
    } else if (e.key === 'ArrowUp' && i > 0 && e.currentTarget.selectionStart === 0) {
      e.preventDefault();
      setFocusId(blocks[i - 1].id);
    } else if (e.key === 'ArrowDown' && i < blocks.length - 1 && e.currentTarget.selectionStart === b.text.length) {
      e.preventDefault();
      setFocusId(blocks[i + 1].id);
    }
  };

  return (
    <div className="flex flex-col gap-0.5">
      {blocks.map((b, i) => (
        <div key={b.id} className={`relative flex items-start gap-2.5 ${b.type === 'quote' ? 'my-1 border-l-[3px] border-accent pl-3.5' : ''}`}>
          {b.type === 'bullet' && <span aria-hidden="true" className="mt-[13px] h-1.5 w-1.5 shrink-0 rounded-full bg-soft" />}
          {b.type === 'todo' && (
            <input
              type="checkbox"
              checked={!!b.checked}
              disabled={readOnly}
              onChange={(e) => update(b.id, { checked: e.target.checked })}
              aria-label="Хийсэн эсэх"
              className="mt-[7px] h-[17px] w-[17px] shrink-0 accent-[var(--accent)]"
            />
          )}
          <textarea
            ref={(el) => {
              refs.current[b.id] = el;
            }}
            rows={1}
            value={b.text}
            readOnly={readOnly}
            aria-label={TYPES.find((t) => t.type === b.type)?.label}
            placeholder={i === 0 && blocks.length === 1 ? '«/» гэж бичээд блок сонгоно уу…' : b.type === 'p' ? '' : TYPES.find((t) => t.type === b.type)?.label}
            onChange={(e) => onText(b, e.target.value)}
            onKeyDown={(e) => onKey(e, b, i)}
            onBlur={() => setTimeout(() => setMenu((m) => (m?.id === b.id ? null : m)), 150)}
            className={`w-full resize-none overflow-hidden bg-transparent outline-none placeholder:text-muted ${STYLE[b.type]} ${b.type === 'todo' && b.checked ? 'text-muted line-through' : ''}`}
          />
          {menu?.id === b.id && (
            <div role="menu" aria-label="Блок сонгох" className="absolute left-0 top-full z-20 mt-1 w-72 rounded-xl border border-line bg-side p-1.5 shadow-[var(--shadow)]">
              <div className="eyebrow px-2.5 py-1.5">Блок</div>
              {TYPES.map((t, ti) => (
                <button
                  key={t.type}
                  type="button"
                  role="menuitem"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    chooseType(b.id, t.type);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left ${ti === menu.index ? 'bg-raised' : 'hover:bg-raised'}`}
                >
                  <span className="flex h-[30px] w-[30px] items-center justify-center rounded-md border border-line text-xs font-bold text-soft">{t.icon}</span>
                  <span>
                    <span className="block text-sm text-head">{t.label}</span>
                    <span className="block text-xs text-muted">{t.hint}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
