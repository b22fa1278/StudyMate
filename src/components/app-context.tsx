'use client';

import { createContext, useContext } from 'react';
import type { Profile } from '@/lib/types';
import type { ThemePrefs } from '@/lib/theme';

export type AppCtx = {
  user: { id: string; email: string };
  profile: Profile;
  setProfile: (p: Profile) => void;
  theme: ThemePrefs;
  setTheme: (patch: Partial<ThemePrefs>) => void;
  toast: (text: string, tone?: 'ok' | 'error') => void;
};

export const AppContext = createContext<AppCtx | null>(null);

export function useApp(): AppCtx {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp() нь <Shell> дотор ашиглагдана');
  return ctx;
}
