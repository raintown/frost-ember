// Stress test: N phòng x M người chơi giả lập (random-walk + chặt cây + ping...). Đo băng thông phía client.
// Dùng:  npx tsx scripts/stress.ts rooms=50 per=6 secs=60   (server nên chạy với FE_METRICS=1)
import { Client } from 'colyseus.js';
const arg = (k: string, d: number) => Number(process.argv.find(a => a.startsWith(k + '='))?.split('=')[1] ?? d);
const ROOMS = arg('rooms', 50), PER = arg('per', 6), SECS = arg('secs', 60), URL = process.env.URL || 'ws://localhost:2567';
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
let bytes = 0, msgs = 0, errors = 0, drops = 0, up = 0;
const wire = (r: any) => r.connection.transport.ws.addEventListener('message', (e: any) => { bytes += e.data.byteLength ?? e.data.length ?? 0; msgs++; });

async function runRoom(i: number, timers: any[]) {
  const host: any = await new Client(URL).create('game', { name: `H${i}` }); const all = [host]; wire(host);
  for (let j = 1; j < PER; j++) { const r: any = await new Client(URL).joinById(host.roomId, { name: `P${i}_${j}` }); wire(r); all.push(r); }
  up += all.length;
  for (const r of all) { for (const m of ['fx', 'emote', 'summary']) r.onMessage(m, () => {}); r.onError(() => errors++); r.onLeave(() => drops++); }
  host.send('start'); await sleep(300);
  for (const r of all) {
    let tx = 800, ty = 800, id: string | null = null, x = -1, y = -1;
    timers.push(setInterval(() => {
      const me = r.state.players?.get(r.sessionId); if (!me) return;
      if (x < 0) { x = me.x; y = me.y; }
      if (Math.hypot(tx - x, ty - y) < 12 || Math.random() < 0.01) {
        const n = r.state.nodes[Math.floor(Math.random() * r.state.nodes.length)]; if (n) { tx = n.x; ty = n.y; id = n.id; }
      }
      const d = Math.hypot(tx - x, ty - y) || 1, st = Math.min(7.5, d); x += (tx - x) / d * st; y += (ty - y) / d * st;
      r.send('move', { x, y, sprint: false });
      r.send('hold', { id: d < 40 ? id : null });
      const q = Math.random();
      if (q < 0.002) r.send('ping', { type: ['wood', 'soup', 'defend', 'help'][Math.floor(Math.random() * 4)] });
      else if (q < 0.005) r.send('swing'); else if (q < 0.007) r.send('throw', {}); else if (q < 0.008) r.send('emote', { i: 0 });
    }, 50));
  }
}
(async () => {
  const timers: any[] = []; const t0 = Date.now();
  const q = [...Array(ROOMS).keys()]; const workers = Array.from({ length: 5 }, async () => { for (let i = q.shift(); i !== undefined; i = q.shift()) { try { await runRoom(i, timers); } catch (e: any) { errors++; console.log('room', i, 'failed:', e.message); } await sleep(50); } });
  await Promise.all(workers);
  console.log(`connected ${up}/${ROOMS * PER} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  await sleep(3000); const b0 = bytes, m0 = msgs, w0 = Date.now();
  await sleep(SECS * 1000);
  const dt = (Date.now() - w0) / 1000, cl = Math.max(1, up - drops);
  console.log(`RESULT clients=${cl} errors=${errors} drops=${drops} | per client: ${((bytes - b0) / dt / cl / 1024).toFixed(2)} KB/s (${((bytes - b0) / dt / cl * 8 / 1000).toFixed(1)} kbps), ${((msgs - m0) / dt / cl).toFixed(1)} msg/s | total out: ${((bytes - b0) / dt / 1024).toFixed(0)} KB/s`);
  timers.forEach(clearInterval); process.exit(0);
})();
