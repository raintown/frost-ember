// Chạy server với FE_TIMESCALE=10. 2 người: B thoát sớm, A ở lại tới hết trận -> kiểm tra bảng tổng kết.
import { Client } from 'colyseus.js';
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
(async () => {
  const a: any = await new Client('ws://localhost:2567').create('game', { name: 'Stay' });
  const b: any = await new Client('ws://localhost:2567').joinById(a.roomId, { name: 'Quit' });
  let sum: any = null; for (const r of [a, b]) { r.onMessage('fx', () => {}); r.onMessage('left', () => {}); r.onMessage('summary', (m: any) => { if (r === a) sum = m; }); }
  await sleep(150); a.send('start'); await sleep(2500); await b.leave(true);
  const t0 = Date.now(); while (!sum && Date.now() - t0 < 90000) await sleep(500);
  const ok = (c: boolean, m: string) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
  ok(!!sum, 'trận vẫn chạy tới hết khi một người thoát'); if (!sum) process.exit(1);
  console.log('  kết quả:', sum.result, '| rows:', sum.rows.map((r: any) => `${r.name}${r.left ? '(rời)' : ''}=${r.shards}`).join(', '));
  const rq = sum.rows.find((r: any) => r.name === 'Quit'), rs = sum.rows.find((r: any) => r.name === 'Stay');
  ok(rq && rq.left === true && rq.shards === 0, 'người rời giữa trận: đánh dấu "rời", 0 Ember Shards');
  ok(rs && !rs.left && rs.shards > 0, 'người ở lại vẫn nhận Ember Shards');
  process.exit(process.exitCode ?? 0);
})();
