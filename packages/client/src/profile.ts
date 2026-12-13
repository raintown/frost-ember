// Hồ sơ người chơi: Supabase Anonymous Auth (user_id lưu localStorage bởi supabase-js). Không cấu hình -> chế độ local.
import { createClient, SupabaseClient, Session } from '@supabase/supabase-js';
import { SKINS } from '@fe/shared';

export interface Profile { shards: number; owned: string[]; equipped: string }
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined, anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const sb: SupabaseClient | null = url && anon ? createClient(url, anon) : null;
export const online = !!sb;
const LEGACY_SKINS: Record<string, string> = { default: 'explorer', bear: 'ember_robot', penguin: 'snow_hunter', mage: 'snowman' };
const migrateSkin = (id: string) => LEGACY_SKINS[id] ?? id;
let cache: Profile = { shards: 0, owned: ['explorer'], equipped: 'explorer' };
let session: Session | null = null;
const LKEY = 'fe_profile';
const normalize = (profile: Partial<Profile>): Profile => {
  const owned = Array.isArray(profile.owned) ? [...new Set(profile.owned.map(migrateSkin))] : ['explorer'];
  return {
    shards: typeof profile.shards === 'number' ? profile.shards : 0,
    owned: owned.includes('explorer') ? owned : ['explorer', ...owned],
    equipped: typeof profile.equipped === 'string' ? migrateSkin(profile.equipped) : 'explorer',
  };
};
const loadLocal = () => { try { cache = normalize(JSON.parse(localStorage.getItem(LKEY) || '{}')); } catch { /* mặc định */ } return cache; };
const saveLocal = () => localStorage.setItem(LKEY, JSON.stringify(cache));
export const get = () => cache;

async function refresh() {
  const { data, error } = await sb!.from('profiles').select('shards,owned,equipped').maybeSingle();
  if (error) throw error;
  if (data) cache = normalize(data as Profile); return cache;
}
export async function init(): Promise<Profile> {
  if (!sb) return loadLocal();
  try {
    session = (await sb.auth.getSession()).data.session;
    if (!session) {
      const { data, error } = await sb.auth.signInAnonymously();
      if (error) throw error;
      session = data.session;
    }
    if (!session) throw new Error('Supabase authentication did not return a session');
    const { error } = await sb.rpc('ensure_profile');
    if (error) throw error;
    return await refresh();
  } catch (e) { console.warn('Supabase lỗi, dùng chế độ local', e); sb && (session = null); return loadLocal(); }
}
export async function buy(id: string): Promise<string> {
  const sk = SKINS.find(s => s.id === id); if (!sk) return 'Skin không tồn tại';
  if (sb && session) { const { error } = await sb.rpc('buy_skin', { skin: id }); if (error) return error.message.includes('enough') ? 'Chưa đủ Ember Shards' : error.message; await refresh(); return ''; }
  if (cache.shards < sk.price) return 'Chưa đủ Ember Shards';
  cache.shards -= sk.price; if (!cache.owned.includes(id)) cache.owned.push(id); saveLocal(); return '';
}
export async function equip(id: string): Promise<string> {
  if (!cache.owned.includes(id)) return 'Chưa sở hữu skin này';
  if (sb && session) { const { error } = await sb.rpc('equip_skin', { skin: id }); if (error) return error.message; await refresh(); return ''; }
  cache.equipped = id; saveLocal(); return '';
}
// Sau trận: online -> server đã cộng xu (service role), chỉ cần tải lại; local -> tự cộng
export async function afterMatch(earned: number) {
  if (sb && session) { await new Promise(r => setTimeout(r, 800)); await refresh(); return; }
  cache.shards += earned; saveLocal();
}
export async function joinOpts(name: string) {
  if (sb) { const s = (await sb.auth.getSession()).data.session; if (s) session = s; }
  return { name, token: session?.access_token, skin: cache.equipped };
}
