import { NextResponse } from 'next/server';
import { createClient, createServiceClient } from '@/lib/supabase/server';

/**
 * Бүртгэл устгах. Ахлагч байсан бүлгүүдийн эрхийг хамгийн эрт нэгдсэн гишүүнд
 * автоматаар шилжүүлж, бусад гишүүдийн бүлэг устахаас сэргийлнэ.
 */
export async function POST() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Нэвтрээгүй байна' }, { status: 401 });
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ error: 'Сервер дээр SUPABASE_SERVICE_ROLE_KEY тохируулаагүй байна' }, { status: 500 });

  const admin = createServiceClient();
  const { data: led } = await admin.from('groups').select('id').eq('leader_id', user.id);
  for (const g of led ?? []) {
    const { data: next } = await admin.from('group_members').select('user_id').eq('group_id', g.id).neq('user_id', user.id).order('joined_at').limit(1).maybeSingle();
    if (next) await admin.from('groups').update({ leader_id: next.user_id }).eq('id', g.id);
  }

  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
