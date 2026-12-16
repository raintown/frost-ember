import { Client, Room } from 'colyseus.js';
import * as profile from './profile';

const host = location.hostname || 'localhost';
const url = (import.meta as any).env?.VITE_SERVER_URL || `ws://${host}:2567`;
export const client = new Client(url);
const KEY = 'fe_reconnect';

let leaving = false;
function remember(room: Room) { leaving = false; sessionStorage.setItem(KEY, room.reconnectionToken); watch(room); }
export function send<T = unknown>(room: Room, type: string, message?: T): boolean {
  if (!room.connection?.isOpen) return false;
  try {
    room.send(type, message);
    return true;
  } catch (error) {
    if (!room.connection?.isOpen) return false;
    throw error;
  }
}
// Task 2.4: nếu mất kết nối giữa trận, tự thử nối lại; F5 cũng khôi phục qua sessionStorage
function watch(room: Room) {
  room.onLeave((code) => { if (leaving) return; if (code > 1000) tryReconnect(room); else sessionStorage.removeItem(KEY); });
}
async function tryReconnect(old: Room) {
  for (let i = 0; i < 10; i++) {
    try { const r = await client.reconnect(sessionStorage.getItem(KEY)!); (window as any).__onRoom?.(r); remember(r); return; }
    catch { await new Promise(res => setTimeout(res, 1500)); }
  }
  sessionStorage.removeItem(KEY);
}
export async function createPrivate(name: string) { const r = await client.create('game', await profile.joinOpts(name)); remember(r); return r; }
export async function joinCode(code: string, name: string) { const r = await client.joinById(code.toUpperCase(), await profile.joinOpts(name)); remember(r); return r; }
export async function quickPlay(name: string) { const r = await client.joinOrCreate('quick', await profile.joinOpts(name)); remember(r); return r; }
export async function restore(): Promise<Room | null> {
  const t = sessionStorage.getItem(KEY); if (!t) return null;
  try { const r = await client.reconnect(t); remember(r); return r; } catch { sessionStorage.removeItem(KEY); return null; }
}
/** Thoát chủ động: không thử kết nối lại, xóa token */
export async function leave(room: Room) {
  leaving = true;
  sessionStorage.removeItem(KEY);
  if (!room.connection?.isOpen) { room.removeAllListeners(); return; }
  try { await room.leave(true); } catch { room.removeAllListeners(); }
}
export const leaveStore = () => sessionStorage.removeItem(KEY);
