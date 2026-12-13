// Supabase (service role) — xác thực token, kiểm tra skin sở hữu, cộng Ember Shards.
// Không có SUPABASE_URL/SUPABASE_SERVICE_KEY -> chế độ "local" (dev): không lưu xu trên server.
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { SKINS } from '@fe/shared';

const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_KEY;
const admin: SupabaseClient | null = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
export const mode = admin ? 'supabase' : 'local';

export async function verify(token?: string): Promise<string | null> {
  if (!admin || !token) return null;
  try { const { data, error } = await admin.auth.getUser(token); return error ? null : data.user?.id ?? null; } catch { return null; }
}
export async function resolveSkin(userId: string | null, want?: string): Promise<string> {
  if (!want || !SKINS.some(s => s.id === want)) return 'explorer';
  if (!admin) return want;                 // local/dev: tin client
  if (!userId || want === 'explorer') return 'explorer';
  try {
    const { data } = await admin.from('profiles').select('owned').eq('user_id', userId).maybeSingle();
    return (data?.owned as string[] | undefined)?.includes(want) ? want : 'explorer';
  } catch { return 'explorer'; }
}
export async function award(userId: string, amount: number) {
  if (!admin) return;
  try { await admin.rpc('award_shards', { uid: userId, amount }); } catch (e) { console.error('award_shards failed', e); }
}
