import type { Accent, TextSize, ThemeMode } from './types';

export type ThemePrefs = { mode: ThemeMode; accent: Accent; size: TextSize };
export const DEFAULT_THEME: ThemePrefs = { mode: 'dark', accent: 'teal', size: 'md' };
const KEY = 'sm-theme';

export function resolveMode(mode: ThemeMode): 'dark' | 'light' {
  if (mode !== 'system') return mode;
  if (typeof window === 'undefined' || !window.matchMedia) return 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** <html> дээр data-theme / data-accent / data-size тавина. */
export function applyTheme(p: ThemePrefs) {
  const h = document.documentElement;
  h.dataset.theme = resolveMode(p.mode);
  h.dataset.accent = p.accent;
  h.dataset.size = p.size;
}

export function readStoredTheme(): ThemePrefs {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...DEFAULT_THEME, ...JSON.parse(raw) } : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function storeTheme(p: ThemePrefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* хувийн горимд localStorage хаалттай байж болно */
  }
}

/** Хуудас зурагдахаас өмнө (THEME_INIT_SCRIPT дотор) ажиллах хэсэг: хугацаа дууссан бол асаахгүй */
export const HOLIDAY_INIT = `try{var hid=localStorage.getItem('sm-holiday');var n=new Date();var t=(n.getMonth()+1)*100+n.getDate();if(hid==='newyear'&&(t>=1201||t<=110)){document.documentElement.dataset.holiday=hid;}}catch(e){}`;

/** Хуудас зурагдахаас өмнө ажиллах жижиг скрипт — өнгө "анивчихаас" сэргийлнэ. */
export const THEME_INIT_SCRIPT = `(function(){try{var s=JSON.parse(localStorage.getItem('${KEY}')||'{}');var m=s.mode||'dark';var d=m==='system'?(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):m;var h=document.documentElement;h.dataset.theme=d;h.dataset.accent=s.accent||'teal';h.dataset.size=s.size||'md';}catch(e){document.documentElement.dataset.theme='dark';}${HOLIDAY_INIT}})();`;
