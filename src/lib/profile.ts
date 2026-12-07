import type { Profile } from './types';

/** Профайлын мөр олдоогүй үед (жишээ нь триггер тохируулаагүй) ашиглах анхдагч утга. */
export function fallbackProfile(id: string, name: string): Profile {
  return {
    id,
    full_name: name,
    school: null,
    major: null,
    role: 'student',
    plan: 'free',
    suspended: false,
    default_reminders: [4320, 1440, 180],
    theme_mode: 'dark',
    accent: 'teal',
    text_size: 'md',
    last_seen_at: null,
    created_at: new Date().toISOString(),
  };
}

export const displayName = (p: { full_name: string | null } | null | undefined) => p?.full_name?.trim() || 'Хэрэглэгч';
export const initial = (name: string | null | undefined) => (name?.trim()?.[0] ?? '?').toUpperCase();
