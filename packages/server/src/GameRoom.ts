import { Room, Client } from 'colyseus';
import { C, EMOTES, phaseAt } from '@fe/shared';
import * as store from './store';
import { NodeSchema, PingSchema, PlayerSchema, RoomState } from './schema';
import { WaveSystem } from './WaveSystem';
import { BotAI } from './BotAI';
import { rooms, recordTick } from './metrics';

const DUR: Record<string, number> = { tree: C.TREE.chopTime, bush: C.BUSH.time, hearth: 0.3, pot: 0.3, rock: 1.6, drift: 0.4 };
const REACH = 70, TS = Number(process.env.FE_TIMESCALE) || 1; // FE_TIMESCALE: chỉ dùng cho mô phỏng test
const TORCH = { secs: 45, hits: 5, cost: 5, dmg: 20, range: 60, cd: 0.5 }, FLINT = { dmg: 30, range: 320 };
const PING_TYPES = ['wood', 'soup', 'defend', 'help'];
const codes = new Set<string>();
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => { let c = ''; do { c = Array.from({ length: 4 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join(''); } while (codes.has(c)); codes.add(c); return c; };
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

export class GameRoom extends Room<RoomState> {
  maxClients = 6; humans = 1;
  hold = new Map<string, { id: string | null; t: number }>();
  nodeById = new Map<string, NodeSchema>();
  private lastMove = new Map<string, number>(); private swingCd = new Map<string, number>(); private pingCd = new Map<string, number>();
  private respawn = new Map<string, number>(); private sprint = new Map<string, boolean>();
  private waves = new WaveSystem(this); private bots = new BotAI(this);
  private driftT = 0; private seq = 0;
  private users = new Map<string, string>(); private stats = new Map<string, { wood: number; thaw: number; soups: number }>();
  private emoteCd = new Map<string, number>();
  private st(sid: string) { let o = this.stats.get(sid); if (!o) { o = { wood: 0, thaw: 0, soups: 0 }; this.stats.set(sid, o); } return o; }

  async onAuth(_c: Client, o: { token?: string; skin?: string }) {
    const userId = await store.verify(o?.token);
    return { userId, skin: await store.resolveSkin(userId, o?.skin) };
  }

  radius() { return C.FIRE.rMin + (C.FIRE.rMax - C.FIRE.rMin) * (this.state.fire / C.FIRE.max); }

  onCreate() {
    rooms.add(this);
    this.setState(new RoomState());
    const code = newCode(); this.roomId = code; this.state.code = code;
    this.state.isPublic = this.roomName === 'quick';
    const add = (id: string, kind: string, x: number, y: number) => {
      const n = new NodeSchema(); n.id = id; n.kind = kind; n.x = x; n.y = y; n.alive = kind !== 'tree';
      this.state.nodes.push(n); this.nodeById.set(id, n); return n;
    };
    add('hearth', 'hearth', C.HEARTH.x, C.HEARTH.y); add('pot', 'pot', C.HEARTH.x + 70, C.HEARTH.y + 40);
    let seed = 1337; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const place = (id: string, kind: string) => {
      let x = 0, y = 0;
      do { x = 60 + rnd() * (C.WORLD - 120); y = 60 + rnd() * (C.WORLD - 120); } while (Math.hypot(x - C.HEARTH.x, y - C.HEARTH.y) < 180);
      return add(id, kind, Math.round(x), Math.round(y));
    };
    for (let i = 0; i < 12; i++) place('t' + i, 'tree').alive = true;
    for (let i = 0; i < C.BUSH.count; i++) place('b' + i, 'bush');
    for (let i = 0; i < 4; i++) place('r' + i, 'rock');

    this.onMessage('move', (c, m: { x: number; y: number; sprint?: boolean }) => this.onMove(c, m));
    this.onMessage('hold', (c, m: { id: string | null }) => {
      const h = this.hold.get(c.sessionId); if (!h) return;
      if (h.id !== m.id) h.t = 0; h.id = m.id ?? null;
    });
    const me = (c: Client) => { const p = this.state.players.get(c.sessionId); return p && this.state.status === 'playing' && !p.frozen ? p : null; };
    this.onMessage('eat', (c) => { const p = me(c); if (p) this.eat(p); });
    this.onMessage('swing', (c) => { const p = me(c); if (!p) return; if (p.torch <= 0) this.takeTorch(p); else this.swing(c.sessionId, p); });
    this.onMessage('throw', (c, m: { dx?: number; dy?: number }) => { const p = me(c); if (p) this.throwFlint(p, m?.dx, m?.dy); });
    this.onMessage('ping', (c, m: { type: string }) => {
      const p = me(c); if (!p || !PING_TYPES.includes(m?.type) || (this.pingCd.get(c.sessionId) ?? 0) > this.state.t) return;
      this.pingCd.set(c.sessionId, this.state.t + 1);
      const g = new PingSchema(); g.id = 'g' + this.seq++; g.type = m.type; g.owner = c.sessionId; g.x = Math.round(p.x); g.y = Math.round(p.y); (g as any).born = this.state.t;
      this.state.pings.push(g); this.bots.assign(m.type, c.sessionId, p.x, p.y);
    });
    this.onMessage('emote', (c, m: { i: number }) => {
      if (!EMOTES[m?.i] || (this.emoteCd.get(c.sessionId) ?? 0) > Date.now()) return;
      this.emoteCd.set(c.sessionId, Date.now() + 1500); this.broadcast('emote', { sid: c.sessionId, i: m.i });
    });
    this.onMessage('start', (c) => { if (c.sessionId === this.state.host && this.state.status === 'lobby') this.start(); });
    this.setSimulationInterval((ms) => { const t0 = performance.now(); for (let i = 0; i < TS; i++) this.tick(ms / 1000); recordTick(performance.now() - t0); }, 50); // 20 Hz
  }

  onDispose() { codes.delete(this.roomId); rooms.delete(this); }

  onJoin(client: Client, opts: { name?: string }) {
    const p = new PlayerSchema();
    p.name = (opts?.name || 'Người chơi').toString().slice(0, 14);
    const au = (client.auth ?? {}) as { userId?: string | null; skin?: string };
    p.skin = au.skin ?? 'explorer'; if (au.userId) this.users.set(client.sessionId, au.userId);
    p.x = C.HEARTH.x - 60; p.y = C.HEARTH.y + 60;
    this.state.players.set(client.sessionId, p);
    this.hold.set(client.sessionId, { id: null, t: 0 });
    if (!this.state.host) this.state.host = client.sessionId;
    if (this.state.isPublic && this.state.countdown <= 0) this.state.countdown = 5;
    if (this.state.isPublic && this.clients.length >= this.maxClients) this.start();
  }

  async onLeave(client: Client, consented: boolean) {
    const p = this.state.players.get(client.sessionId);
    if (p && this.state.status === 'playing' && consented) {
      // Thoát chủ động giữa trận
      const sid = client.sessionId; this.hold.delete(sid);
      const othersHuman = [...this.state.players.entries()].some(([id, q]) => id !== sid && !q.isBot && !q.dead);
      if (othersHuman) { p.dead = true; p.frozen = true; p.torch = 0; this.broadcast('left', { name: p.name }); } // nhân vật "chết", đồng đội chơi tiếp
      else this.state.players.delete(sid);                                                                         // chỉ còn Bot: phòng đóng, Bot cũng thoát
      if (this.state.host === sid) this.state.host = this.clients.find(c => c.sessionId !== sid)?.sessionId ?? '';
      return;
    }
    if (p && this.state.status === 'playing' && !consented) {
      p.connected = false; // BotAI tạm điều khiển nhân vật trong lúc chờ
      try { await this.allowReconnection(client, 60); p.connected = true; return; } catch { /* hết hạn */ }
      p.connected = true; p.isBot = true; p.name = p.name; return; // hết hạn: ở lại làm Bot
    }
    this.state.players.delete(client.sessionId); this.hold.delete(client.sessionId);
    if (this.state.host === client.sessionId) this.state.host = this.clients.find(c => c.sessionId !== client.sessionId)?.sessionId ?? '';
  }

  private start() {
    const s = this.state; if (s.status !== 'lobby') return;
    this.humans = s.players.size;
    for (let i = 1; i <= C.MAX_PLAYERS - this.humans; i++) { // Bot-fill: 6 - humanCount
      const b = new PlayerSchema(); b.isBot = true; b.name = 'Bot ' + i; s.players.set('bot:' + i, b); this.hold.set('bot:' + i, { id: null, t: 0 });
    }
    s.status = 'playing'; s.countdown = 0; this.lock();
    let i = 0; const n = s.players.size;
    s.players.forEach((p) => { const a = (i++ / n) * Math.PI * 2; p.x = Math.round(C.HEARTH.x + Math.cos(a) * 70); p.y = Math.round(C.HEARTH.y + Math.sin(a) * 70); (p as any).fx = undefined; });
  }

  private onMove(c: Client, m: { x: number; y: number; sprint?: boolean }) {
    const p = this.state.players.get(c.sessionId);
    if (!p || p.frozen || !p.connected || this.state.status !== 'playing' || !Number.isFinite(m.x) || !Number.isFinite(m.y)) return;
    const now = Date.now(), dt = Math.min(0.3, (now - (this.lastMove.get(c.sessionId) ?? now - 50)) / 1000);
    this.lastMove.set(c.sessionId, now);
    const max = C.SPEED * C.STAMINA.sprintMul * dt + 12;
    let dx = m.x - p.x, dy = m.y - p.y; const d = Math.hypot(dx, dy);
    if (d > max) { dx *= max / d; dy *= max / d; }
    p.x = Math.round(Math.min(C.WORLD, Math.max(0, p.x + dx))); p.y = Math.round(Math.min(C.WORLD, Math.max(0, p.y + dy))); (p as any).fx = undefined;
    this.sprint.set(c.sessionId, !!m.sprint && d > 1);
  }

  give(p: PlayerSchema, it: string) { const k = p.inv.findIndex(v => v === ''); if (k < 0) return false; p.inv[k] = it; return true; }
  take(p: PlayerSchema, it: string) { const k = p.inv.findIndex(v => v === it); if (k < 0) return false; p.inv[k] = ''; return true; }
  eat(p: PlayerSchema) {
    if (p.frozen || !this.take(p, 'soup')) return;
    p.stam = C.STAMINA.max; p.temp = Math.min(100, p.temp + C.SOUP.temp); p.buff = C.SOUP.buff;
  }
  takeTorch(p: PlayerSchema) {
    if (p.torch > 0 || dist(p, C.HEARTH) > 90 || this.state.fire <= TORCH.cost) return;
    this.state.fire -= TORCH.cost; p.torch = TORCH.secs; p.torchHits = TORCH.hits;
  }
  swing(sid: string, p: PlayerSchema) {
    if (p.torch <= 0 || (this.swingCd.get(sid) ?? 0) > this.state.t) return;
    this.swingCd.set(sid, this.state.t + TORCH.cd);
    let best: any = null, bd = TORCH.range;
    this.state.enemies.forEach(e => { const d = dist(p, e); if (d < bd) { bd = d; best = e; } });
    if (!best) return;
    const dx = best.x - C.HEARTH.x, dy = best.y - C.HEARTH.y, d = Math.hypot(dx, dy) || 1;
    best.x = Math.round(best.x + dx / d * 35); best.y = Math.round(best.y + dy / d * 35); best.fx = undefined; // đẩy lùi
    this.waves.damage(best, TORCH.dmg, p);
    if (--p.torchHits <= 0) p.torch = 0;
    this.broadcast('fx', { t: 'swing', x: p.x, y: p.y });
  }
  throwFlint(p: PlayerSchema, ax?: number, ay?: number) {
    if (!p.inv.some(v => v === 'flint')) return;
    let ux = 0, uy = 0; const al = Math.hypot(ax ?? 0, ay ?? 0);
    if (al > 0.1) { ux = ax! / al; uy = ay! / al; }
    else { let b: any = null, bd = FLINT.range; this.state.enemies.forEach(e => { const d = dist(p, e); if (d < bd) { bd = d; b = e; } }); if (!b) return; ux = (b.x - p.x) / bd; uy = (b.y - p.y) / bd; }
    this.take(p, 'flint');
    let hit: any = null, ht = FLINT.range;
    this.state.enemies.forEach(e => { const t = (e.x - p.x) * ux + (e.y - p.y) * uy; const off = Math.abs((e.x - p.x) * uy - (e.y - p.y) * ux); if (t > 0 && t < ht && off < 30) { ht = t; hit = e; } });
    if (hit) this.waves.damage(hit, FLINT.dmg, p);
    this.broadcast('fx', { t: 'throw', x: p.x, y: p.y, tx: p.x + ux * ht, ty: p.y + uy * ht });
  }

  private removeNode(id: string) { const i = this.state.nodes.findIndex(n => n.id === id); if (i >= 0) this.state.nodes.splice(i, 1); this.nodeById.delete(id); }

  private finish(sid: string, p: PlayerSchema, n: NodeSchema) {
    const s = this.state, ph = phaseAt(s.t);
    if (n.kind === 'tree') {
      for (let i = 0; i < C.TREE.wood; i++) this.give(p, 'wood');
      if (Math.random() < (s.t >= 270 ? C.TREE.resinChanceLate : C.TREE.resinChance)) this.give(p, 'resin');
      n.alive = false; this.respawn.set(n.id, s.t + ph.treeRespawn);
    } else if (n.kind === 'drift') { if (this.give(p, 'wood')) this.removeNode(n.id); }
    else if (n.kind === 'rock') {
      if (this.give(p, 'flint')) { if (Math.random() < 0.1) this.give(p, 'coal'); n.alive = false; this.respawn.set(n.id, s.t + 25); }
    } else if (n.kind === 'bush') {
      if (this.give(p, 'berry')) { n.alive = false; this.respawn.set(n.id, s.t + C.BUSH.respawn); }
    } else if (n.kind === 'hearth') {
      if (this.take(p, 'resin')) { this.st(sid).wood++; s.fire = Math.min(C.FIRE.max, s.fire + C.FX.resin); this.waves.stunNear(this.radius() + 80, 3); }
      else if (this.take(p, 'wood')) { this.st(sid).wood++; s.fire = Math.min(C.FIRE.max, s.fire + C.FX.wood); }
      else if (this.take(p, 'coal')) s.fireLock = 15; // Than Cổ Đại: khóa tụt lửa 15s
    } else if (n.kind === 'pot') {
      if (s.potReady) { if (this.give(p, 'soup')) { s.potReady = false; this.st(sid).soups++; } }
      else if (s.potCook <= 0 && s.potIng < C.SOUP.capacity && this.take(p, 'berry')) {
        if (++s.potIng >= C.SOUP.capacity) s.potCook = C.SOUP.cookTime;
      }
    }
  }

  private tick(dt: number) {
    const s = this.state;
    if (s.status === 'lobby') {
      if (s.isPublic && s.countdown > 0 && (s.countdown = Math.max(0, s.countdown - dt)) <= 0) this.start();
      return;
    }
    if (s.status !== 'playing') return;
    s.t += dt;
    const ph = phaseAt(s.t), scale = this.humans <= 1 ? 0.85 : this.humans <= 3 ? 0.95 : 1;
    if (s.fireLock > 0) s.fireLock = Math.max(0, s.fireLock - dt); else s.fire = Math.max(0, s.fire - ph.fireDrain * scale * dt);
    const rad = this.radius();
    if (s.potCook > 0 && (s.potCook -= dt) <= 0) { s.potCook = 0; s.potReady = true; s.potIng = 0; }

    let trees = 0; s.nodes.forEach(x => { if (x.kind === 'tree' && x.alive) trees++; });
    for (const [id, at] of this.respawn) {
      const nd = this.nodeById.get(id); if (!nd) { this.respawn.delete(id); continue; }
      if (s.t < at) continue;
      if (nd.kind === 'tree') { if (trees >= ph.maxTrees) continue; trees++; }
      nd.alive = true; this.respawn.delete(id);
    }
    // Cành Khô Bão Thổi: mỗi 10s ở Phase 3-4 dạt 2–3 khúc gỗ vào rìa map
    if (s.t >= 270) {
      this.driftT += dt;
      if (this.driftT >= 10) {
        this.driftT = 0; let have = 0; s.nodes.forEach(n => { if (n.kind === 'drift') have++; });
        for (let i = 0, k = 2 + Math.round(Math.random()); i < k && have < 9; i++, have++) {
          const n = new NodeSchema(), edge = 40 + Math.random() * 90, a = Math.random() * (C.WORLD - 200) + 100, side = Math.floor(Math.random() * 4);
          n.id = 'd' + this.seq++; n.kind = 'drift'; n.x = Math.round(side < 2 ? a : side === 2 ? edge : C.WORLD - edge); n.y = Math.round(side >= 2 ? a : side === 0 ? edge : C.WORLD - edge);
          s.nodes.push(n); this.nodeById.set(n.id, n);
        }
      }
    }
    this.waves.update(dt);
    this.bots.update(dt);

    s.players.forEach((p, sid) => {
      p.buff = Math.max(0, p.buff - dt);
      if (p.torch > 0) { p.torch = Math.max(0, p.torch - dt); if (p.torch <= 0) p.torchHits = 0; }
      if (!p.frozen) {
        const inside = dist(p, C.HEARTH) < rad, sprint = this.sprint.get(sid) && p.stam > 0 && !BotAI.ctl(p);
        p.temp = inside ? Math.min(100, p.temp + C.BODY.warmGain * dt) : Math.max(0, p.temp - ph.tempDrain * (p.buff > 0 ? 0.5 : 1) * dt);
        p.stam = Math.min(100, Math.max(0, p.stam + (sprint ? -C.STAMINA.sprintDrain : C.STAMINA.regen) * dt));
        if (p.temp <= 0) { p.frozen = true; p.torch = 0; }
      }
      const h = this.hold.get(sid);
      if (!h || !h.id || p.frozen) { p.chan = 0; if (h) h.t = 0; return; }
      let dur = 0, ok = false; let node: NodeSchema | undefined, ally: PlayerSchema | undefined;
      if (h.id.startsWith('p:')) {
        ally = s.players.get(h.id.slice(2));
        ok = !!ally && ally !== p && ally.frozen && !ally.dead && dist(p, ally) < REACH; dur = C.BODY.thawTime;
      } else { node = this.nodeById.get(h.id); ok = !!node && node.alive && dist(p, node) < REACH; dur = node ? DUR[node.kind] : 0; }
      if (!ok) { h.t = 0; p.chan = 0; return; }
      h.t += dt; p.chan = Math.min(1, h.t / dur);
      if (h.t >= dur) { h.t = 0; if (ally) { ally.frozen = false; ally.temp = 30; this.st(sid).thaw++; } else this.finish(sid, p, node!); }
    });

    for (let i = s.pings.length - 1; i >= 0; i--) { const g = s.pings[i] as PingSchema; if (s.t - (g as any).born > 6) s.pings.splice(i, 1); }

    const all = [...s.players.values()];
    if (s.fire <= 0) this.end('lose');
    else if (all.some(p => !p.dead) && all.filter(p => !p.dead).every(p => p.frozen)) this.end('lose');
    else if (s.t >= C.WIN_TIME) this.end('win');
  }

  private end(r: 'win' | 'lose') {
    const s = this.state; s.status = 'over'; s.result = r;
    const rows = [...s.players.entries()].map(([sid, p]) => { const t = this.st(sid); return { sid, name: p.name, isBot: p.isBot, left: p.dead, skin: p.skin, wood: t.wood, thaw: t.thaw, kills: p.kills, soups: t.soups, title: '', shards: 0 }; });
    const cats = [['Vua Đốt Củi', 'wood'], ['Thiên Thần Rã Đông', 'thaw'], ['Thợ Săn Bóng Đêm', 'kills'], ['Đầu Bếp Tí Hon', 'soups']] as const;
    const used = new Set<string>(), won = new Set<string>();
    for (const [title, key] of cats) {
      const best = rows.filter(x => !used.has(x.sid) && x[key] > 0).sort((a, b) => b[key] - a[key])[0];
      if (best) { best.title = title; used.add(best.sid); won.add(best.sid); }
    }
    const base = 10 + Math.floor(s.t / 10) + (r === 'win' ? 50 : 0); // Ember Shards
    for (const x of rows) {
      if (!x.title && !x.isBot) x.title = x.left ? 'Đã rời trận' : r === 'win' ? 'Người Sống Sót' : 'Ngọn Lửa Cuối';
      if (x.isBot || x.left) continue; // bot và người bỏ giữa trận không nhận xu
      const active = x.wood + x.thaw + x.kills + x.soups > 0; // chống treo máy ăn xu: không đóng góp -> còn 40%
      x.shards = Math.min(250, Math.round((base + x.kills * 2 + x.thaw * 5 + (won.has(x.sid) ? 10 : 0)) * (active ? 1 : 0.4)));
      const uid = this.users.get(x.sid); if (uid) void store.award(uid, x.shards);
    }
    this.broadcast('summary', { result: r, t: Math.floor(s.t), rows });
    this.clock.setTimeout(() => this.disconnect(), 30000);
  }
}
