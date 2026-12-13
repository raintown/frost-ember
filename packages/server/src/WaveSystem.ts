import { C, PHASES, phaseAt } from '@fe/shared';
import type { GameRoom } from './GameRoom';
import { EnemySchema, PlayerSchema } from './schema';

const INTERVAL = [0, 25, 18, 12], LURKER_HP = [0, 20, 30, 40], BRUTE_HP = 80;
const SPEED = { lurker: 75, brute: 50 }, DMG = { lurker: 10, brute: 25 };

export class WaveSystem {
  private next = 120; private seq = 0;
  private cd = new Map<string, number>(); private stun = new Map<string, number>();
  constructor(private r: GameRoom) {}

  private spawn(kind: 'lurker' | 'brute', hp: number) {
    const e = new EnemySchema(), side = Math.floor(Math.random() * 4), a = Math.random() * C.WORLD;
    e.id = 'e' + this.seq++; e.kind = kind; e.hp = e.maxHp = hp;
    e.x = side === 0 ? a : side === 1 ? a : side === 2 ? 0 : C.WORLD; e.y = side === 0 ? 0 : side === 1 ? C.WORLD : a;
    if (side === 2 || side === 3) e.y = a;
    e.x = Math.round(e.x); e.y = Math.round(e.y); this.r.state.enemies.set(e.id, e);
  }

  stunNear(radius: number, secs: number) {
    this.r.state.enemies.forEach((e, id) => { if (Math.hypot(e.x - C.HEARTH.x, e.y - C.HEARTH.y) < radius) this.stun.set(id, secs); });
  }

  damage(e: EnemySchema, amt: number, by: PlayerSchema) {
    e.hp -= amt;
    if (e.hp > 0) return;
    const s = this.r.state; s.enemies.delete(e.id); this.cd.delete(e.id); this.stun.delete(e.id);
    by.ash++; by.kills++;                                   // Tro Ấm (xu)
    if (Math.random() < 0.3) s.fire = Math.min(C.FIRE.max, s.fire + 8); // Tinh Chất Lửa
  }

  update(dt: number) {
    const s = this.r.state, ph = phaseAt(s.t), idx = PHASES.indexOf(ph);
    if (idx >= 1) {
      this.next = Math.min(this.next, s.t + INTERVAL[idx]);
      if (s.t >= this.next) {
        this.next = s.t + INTERVAL[idx];
        const scale = this.r.humans <= 1 ? 0.8 : this.r.humans <= 3 ? 0.9 : 1;
        const base = idx === 1 ? 1 + Math.round(Math.random()) : idx === 2 ? 2 + Math.round(Math.random()) : 3 + Math.round(Math.random());
        for (let i = 0; i < Math.max(1, Math.round(base * scale)); i++) this.spawn('lurker', LURKER_HP[idx]);
        if (idx === 3) this.spawn('brute', BRUTE_HP);
      }
    }
    s.enemies.forEach((e, id) => {
      const ex = (e as any).fx ?? e.x, ey = (e as any).fy ?? e.y;
      const mv = (nx: number, ny: number) => { (e as any).fx = nx; (e as any).fy = ny; e.x = Math.round(nx); e.y = Math.round(ny); };
      const dx = C.HEARTH.x - ex, dy = C.HEARTH.y - ey, d = Math.hypot(dx, dy) || 1;
      const st = this.stun.get(id) ?? 0;
      if (st > 0) { this.stun.set(id, st - dt); mv(ex - dx / d * 90 * dt, ey - dy / d * 90 * dt); return; }
      const k = e.kind as 'lurker' | 'brute';
      if (d > 30) { mv(ex + dx / d * SPEED[k] * dt, ey + dy / d * SPEED[k] * dt); return; }
      const c = (this.cd.get(id) ?? 0) - dt;
      if (c <= 0) { s.fire = Math.max(0, s.fire - DMG[k]); this.cd.set(id, 1.5); } else this.cd.set(id, c);
    });
  }
}
