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
    avatar_url: null,
    premium_until: null,
    class_periods: null,
  };
}

export const displayName = (p: { full_name: string | null } | null | undefined) => p?.full_name?.trim() || 'Хэрэглэгч';
export const initial = (name: string | null | undefined) => (name?.trim()?.[0] ?? '?').toUpperCase();

/** Premium хүчинтэй эсэх (өгөгдлийн сангийн has_premium()-тэй ижил дүрэм) */
export const isPremium = (p: Pick<Profile, 'plan' | 'premium_until'>) =>
  p.plan === 'premium' && (!p.premium_until || new Date(p.premium_until).getTime() > Date.now());
