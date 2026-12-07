import type { Config } from 'tailwindcss';

// Бүх өнгө CSS хувьсагчаас (globals.css) — бараан/цайвар горим, 5 үндсэн өнгө автоматаар солигдоно.
const v = (name: string) => `var(--${name})`;

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: v('bg'),
        side: v('side'),
        surface: v('surface'),
        raised: v('raised'),
        hero: v('hero'),
        line: v('line'),
        line2: v('line2'),
        text: v('text'),
        muted: v('muted'),
        soft: v('soft'),
        head: v('head'),
        danger: v('danger'),
        warn: v('warn'),
        ok: v('ok'),
        field: v('field'),
        fieldline: v('field-line'),
        chip: v('chip'),
        accent: v('accent'),
        'on-accent': v('on-accent'),
        'accent-soft': v('accent-soft'),
        'accent-line': v('accent-line'),
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'Inter', 'system-ui', 'sans-serif'],
        display: ['var(--font-mont)', 'Montserrat', 'var(--font-inter)', 'sans-serif'],
      },
      borderRadius: { xl2: '14px' },
    },
  },
  plugins: [],
};

export default config;
