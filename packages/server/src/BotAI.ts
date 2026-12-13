import { C } from '@fe/shared';
import type { GameRoom } from './GameRoom';
import { NodeSchema, PlayerSchema } from './schema';

interface Goal { kind: string; tx: number; ty: number; arrive: number; hold?: string; fn?: string }
const H = C.HEARTH, d2 = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

export class BotAI {
  orders = new Map<string, { type: string; until: number; owner: string }>();
  private goals = new Map<string, { g: Goal; at: number }>();
  private warming = new Set<string>(); private throwCd = new Map<string, number>();
  constructor(private r: GameRoom) {}
  static ctl(p: PlayerSchema) { return p.isBot || !p.connected; }

  // Closest-Bot Assignment: 1 Ping điều tối đa 2 Bot gần nhất, không bận việc khẩn cấp
  assign(type: string, owner: string, x: number, y: number) {
    const s = this.r.state, c: { sid: string; d: number }[] = [];
    s.players.forEach((p, sid) => { if (BotAI.ctl(p) && !p.frozen && p.temp >= 25 && sid !== owner) c.push({ sid, d: d2(p, { x, y }) }); });
    c.sort((a, b) => a.d - b.d).slice(0, 2).forEach(b => { this.orders.set(b.sid, { type, until: s.t + 20, owner }); this.goals.delete(b.sid); });
  }

  update(dt: number) {
    const s = this.r.state;
    s.players.forEach((p, sid) => {
      if (!BotAI.ctl(p)) return;
      const h = this.r.hold.get(sid) ?? { id: null, t: 0 }; this.r.hold.set(sid, h);
      if (p.frozen) { h.id = null; return; }
      let st = this.goals.get(sid);
      if (!st || s.t >= st.at) { st = { g: this.think(p, sid), at: s.t + 0.3 }; this.goals.set(sid, st); }
      this.act(p, sid, h, st.g, dt);
    });
  }

  private count(kind: string, self: string) { let n = 0; this.goals.forEach((v, k) => { if (k !== self && v.g.kind === kind) n++; }); return n; }
  private nearest<T extends { x: number; y: number }>(p: { x: number; y: number }, list: T[]) {
    let b: T | null = null, bd = 1e9; for (const o of list) { const d = d2(p, o); if (d < bd) { bd = d; b = o; } } return b;
  }

  private think(p: PlayerSchema, sid: string): Goal {
    const s = this.r.state, rad = this.r.radius();
    let order = this.orders.get(sid); if (order && s.t >= order.until) { this.orders.delete(sid); order = undefined; }
    const has = (i: string) => p.inv.some(v => v === i), free = p.inv.some(v => v === '');
    const nodes = [...s.nodes] as NodeSchema[];
    // 1. Sưởi ấm
    if (p.temp < 25) this.warming.add(sid); if (p.temp >= 70) this.warming.delete(sid);
    if (this.warming.has(sid)) return { kind: 'warm', tx: H.x, ty: H.y, arrive: rad * 0.35 };
    // 2. Cứu người
    const frozen: [string, PlayerSchema][] = []; s.players.forEach((q, id) => { if (q.frozen && !q.dead && id !== sid) frozen.push([id, q]); });
    for (const [id, q] of frozen) {
      const mates: { sid: string; x: number; y: number }[] = [];
      s.players.forEach((b, bid) => { if (BotAI.ctl(b) && !b.frozen && b.temp >= 25) mates.push({ sid: bid, x: b.x, y: b.y }); });
      const near = this.nearest(q, mates);
      if (near && near.sid === sid) return { kind: 'thaw', tx: q.x, ty: q.y, arrive: 30, hold: 'p:' + id };
    }
    if (order?.type === 'help') { const o = s.players.get(order.owner); if (o) return { kind: 'help', tx: o.x, ty: o.y, arrive: 40 }; }
    // 3. Củi
    const needWood = s.fire < 35 || order?.type === 'wood';
    if (needWood && (order?.type === 'wood' || this.count('wood', sid) < 3)) {
      if (has('resin') || has('wood') || has('coal')) return { kind: 'wood', tx: H.x, ty: H.y, arrive: 35, hold: 'hearth' };
      if (free) { const t = this.nearest(p, nodes.filter(n => n.alive && (n.kind === 'tree' || n.kind === 'drift'))); if (t) return { kind: 'wood', tx: t.x, ty: t.y, arrive: 30, hold: t.id }; }
    }
    // 4. Đánh quái
    const foes = [...s.enemies.values()], danger = foes.filter(e => d2(e, H) < 300);
    if ((danger.length || order?.type === 'defend') && (order?.type === 'defend' || this.count('fight', sid) < 3)) {
      if (p.torch <= 0) return { kind: 'fight', tx: H.x, ty: H.y, arrive: 50, fn: 'torch' };
      const e = this.nearest(H, foes);
      if (e) return { kind: 'fight', tx: e.x, ty: e.y, arrive: 38, fn: 'swing' };
    }
    // 5. Nấu súp
    const potBusy = s.potCook > 0 || s.potReady, anySoup = [...s.players.values()].some(q => q.inv.some(v => v === 'soup'));
    if (has('soup') && p.temp < 70) return { kind: 'eat', tx: p.x, ty: p.y, arrive: 9999, fn: 'eat' };
    const wantSoup = order?.type === 'soup' || (!potBusy && !anySoup && s.fire >= 35);
    if (wantSoup || has('berry')) {
      const pot = s.nodes.find(n => n.id === 'pot')!;
      if (s.potReady && free) return { kind: 'soup', tx: pot.x, ty: pot.y, arrive: 30, hold: 'pot' };
      if (has('berry') && !potBusy && s.potIng < C.SOUP.capacity) return { kind: 'soup', tx: pot.x, ty: pot.y, arrive: 30, hold: 'pot' };
      if (free && !potBusy && s.potIng + p.inv.filter(v => v === 'berry').length < C.SOUP.capacity) {
        const b = this.nearest(p, nodes.filter(n => n.alive && n.kind === 'bush'));
        if (b) return { kind: 'soup', tx: b.x, ty: b.y, arrive: 30, hold: b.id };
      }
    }
    // Mặc định: tích củi khi lửa < 70, nếu không thì quanh lửa
    if (s.fire < 70 && (has('wood') || has('resin') || has('coal'))) return { kind: 'wood', tx: H.x, ty: H.y, arrive: 35, hold: 'hearth' };
    if (s.fire < 70 && free) { const t = this.nearest(p, nodes.filter(n => n.alive && n.kind === 'tree')); if (t) return { kind: 'wood', tx: t.x, ty: t.y, arrive: 30, hold: t.id }; }
    return { kind: 'idle', tx: H.x + 40, ty: H.y - 40, arrive: rad * 0.45 };
  }

  private act(p: PlayerSchema, sid: string, h: { id: string | null; t: number }, g: Goal, dt: number) {
    const px = (p as any).fx ?? p.x, py = (p as any).fy ?? p.y;
    const dx = g.tx - px, dy = g.ty - py, d = Math.hypot(dx, dy) || 1;
    const heavy = p.inv.every(i => i === 'wood' || i === 'resin');
    const sp = C.SPEED * 0.9 * (heavy ? C.HEAVY_MUL : 1);
    if (d > g.arrive) { const st = Math.min(sp * dt, d - g.arrive), nx = px + dx / d * st, ny = py + dy / d * st; (p as any).fx = nx; (p as any).fy = ny; p.x = Math.round(nx); p.y = Math.round(ny); }
    const nh = g.hold && d < 55 ? g.hold : null;
    if (h.id !== nh) h.t = 0; h.id = nh;
    if (g.fn === 'eat') this.r.eat(p);
    else if (g.fn === 'torch' && d2(p, H) < 85) this.r.takeTorch(p);
    else if (g.fn === 'swing' && d < 55) this.r.swing(sid, p);
    if (g.kind === 'fight' && p.inv.some(v => v === 'flint') && (this.throwCd.get(sid) ?? 0) <= this.r.state.t) { this.throwCd.set(sid, this.r.state.t + 2); this.r.throwFlint(p); }
  }
}
