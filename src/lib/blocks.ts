import type { Block } from './types';

export const newBlockId = () => Math.random().toString(36).slice(2, 10);

/** Загварын блокуудыг шинэ id-тайгаар хуулна */
export const cloneBlocks = (blocks: Block[] | null | undefined): Block[] => (blocks ?? []).map((b) => ({ ...b, id: newBlockId(), checked: b.type === 'todo' ? false : b.checked }));

/** Жагсаалтад харуулах товч агуулга */
export function blocksPreview(blocks: Block[] | null | undefined, max = 140): string {
  const text = (blocks ?? [])
    .map((b) => b.text.trim())
    .filter(Boolean)
    .join(' · ');
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export const todoProgress = (blocks: Block[] | null | undefined) => {
  const todos = (blocks ?? []).filter((b) => b.type === 'todo');
  return { done: todos.filter((b) => b.checked).length, total: todos.length };
};
