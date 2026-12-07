import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/** Google нэвтрэлт болон и-мэйл баталгаажуулалтын дараа энд буцаж ирнэ. */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const nextParam = searchParams.get('next') ?? '/today';
  const next = nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : '/today';
  if (code) {
    const supabase = createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
  }
  return NextResponse.redirect(`${origin}/login?error=auth`);
}
