import { Client } from 'colyseus.js';
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const ok = (c: boolean, m: string) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const c1 = new Client('ws://localhost:2567'), c2 = new Client('ws://localhost:2567');

const main = async () => {
const a: any = await c1.create('game', { name: 'A', skin: 'ember_robot' });
const code = a.state.code ?? a.roomId;
await sleep(200);
ok(/^[A-Z2-9]{4}$/.test(a.roomId), `mã phòng 4 ký tự: ${a.roomId}`);
const b: any = await c2.joinById(a.roomId, { name: 'B', skin: 'hacker' });
await sleep(200);
ok(a.state.players.size === 2 && b.state.players.size === 2, 'cả 2 thấy 2 người chơi');
ok(a.state.players.get(a.sessionId).skin === 'ember_robot' && b.state.players.get(b.sessionId).skin === 'explorer', 'skin: hợp lệ giữ nguyên, skin lạ -> explorer');
let em: any = null; a.onMessage('emote', (m: any) => { em = m; }); b.onMessage('emote', () => {});
b.send('emote', { i: 1 }); await sleep(150); ok(em && em.sid === b.sessionId && em.i === 1, 'emote broadcast tới mọi người');
a.send('start'); await sleep(300);
ok(b.state.status === 'playing', 'phòng bắt đầu, B nhận trạng thái playing');
ok(a.state.players.size === 6, `Bot-fill: 2 người + 4 bot = ${a.state.players.size}`);
{ let bots = 0; a.state.players.forEach((p: any) => { if (p.isBot) bots++; }); ok(bots === 4, 'có đúng 4 Bot'); }
a.onMessage('fx', () => {}); b.onMessage('fx', () => {});
// Ping + đuốc (A đang ở gần lửa)
const f0 = a.state.fire; a.send('swing'); await sleep(150);
ok(a.state.players.get(a.sessionId).torch > 40 && a.state.fire < f0, `lấy đuốc từ lửa trại (torch=${a.state.players.get(a.sessionId).torch.toFixed(0)})`);
b.send('ping', { type: 'defend' }); await sleep(200);
ok(a.state.pings.length === 1 && a.state.pings[0].type === 'defend', 'Ping hiện ở cả 2 client');
b.send('ping', { type: 'wood' }); await sleep(100);
ok(a.state.pings.length === 1, 'Ping bị giới hạn 1 lần/giây');

// Đồng bộ di chuyển A -> B
const p0 = { ...a.state.players.get(a.sessionId) };
let x = p0.x, y = p0.y;
for (let i = 0; i < 6; i++) { x += 6; a.send('move', { x, y }); await sleep(50); }
await sleep(150);
const seenByB = b.state.players.get(a.sessionId);
ok(Math.abs(seenByB.x - (p0.x + 36)) < 2, `B thấy A di chuyển (${p0.x}→${seenByB.x.toFixed(0)})`);
// Chống teleport
a.send('move', { x: 1500, y: 1500 }); await sleep(120);
ok(b.state.players.get(a.sessionId).x < 600 + 200 + 50 || b.state.players.get(a.sessionId).x < 1000, 'server chặn teleport');

// Chặt cây: dịch A tới gần cây
const tree = [...a.state.nodes].find((n: any) => n.kind === 'tree' && n.alive);
let px = a.state.players.get(a.sessionId).x, py = a.state.players.get(a.sessionId).y;
while (Math.hypot(px - tree.x, py - tree.y) > 30) {
  const d = Math.hypot(tree.x - px, tree.y - py), s = Math.min(14, d);
  px += (tree.x - px) / d * s; py += (tree.y - py) / d * s; a.send('move', { x: px, y: py }); await sleep(50);
}
a.send('hold', { id: tree.id }); await sleep(2100);
const inv = [...a.state.players.get(a.sessionId).inv];
ok(inv.filter((v: string) => v === 'wood').length >= 1, `chặt cây nhận gỗ: ${JSON.stringify(inv)}`);
ok(![...b.state.nodes].find((n: any) => n.id === tree.id).alive, 'cây biến mất ở phía B');
a.send('hold', { id: null });

// Reconnect (Task 2.4)
const token = a.reconnectionToken;
a.connection.transport.ws.close(4001); await sleep(500);
ok(b.state.players.get(a.sessionId)?.connected === false, 'A rớt mạng -> connected=false');
const a2: any = await c1.reconnect(token); await sleep(300);
ok(a2.sessionId === a.sessionId && b.state.players.get(a.sessionId).connected === true, 'A reconnect lấy lại nhân vật');

// Quick play
const q1: any = await new Client('ws://localhost:2567').joinOrCreate('quick', { name: 'Q1' });
const q2: any = await new Client('ws://localhost:2567').joinOrCreate('quick', { name: 'Q2' });
ok(q1.roomId === q2.roomId, 'Quick Play ghép cùng phòng');
await sleep(5600);
ok(q1.state.status === 'playing', 'Quick Play tự bắt đầu sau 5s');
let late = false; try { await new Client('ws://localhost:2567').joinById(q1.roomId, {}); late = true; } catch { /* locked */ }
ok(!late, 'phòng đã khóa sau khi bắt đầu');

  // --- Thoát chủ động giữa trận ---
  const gone = async (id: string) => { try { await new Client('ws://localhost:2567').joinById(id, {}); return false; } catch { return true; } };
  const p1: any = await new Client('ws://localhost:2567').create('game', { name: 'L1' });
  const p2: any = await new Client('ws://localhost:2567').joinById(p1.roomId, { name: 'L2' });
  let leftMsg: any = null; p1.onMessage('left', (m: any) => { leftMsg = m; }); p1.onMessage('fx', () => {}); p2.onMessage('fx', () => {});
  await sleep(150); p1.send('start'); await sleep(300);
  const l2id = p2.sessionId; await p2.leave(true); await sleep(400);
  const dead = p1.state.players.get(l2id);
  ok(dead && dead.dead === true && dead.frozen === true, 'người thoát chủ động -> nhân vật chết (còn lại trong trận)');
  ok(leftMsg && leftMsg.name === 'L2', 'đồng đội nhận thông báo "đã rời trận"');
  ok(p1.state.status === 'playing', 'trận vẫn tiếp tục cho người còn lại');
  await sleep(4000); ok(p1.state.players.get(l2id).frozen === true && p1.state.players.get(l2id).dead, 'Bot không rã đông người đã rời');
  const rid = p1.roomId; await p1.leave(true); await sleep(600);
  ok(await gone(rid), 'người thật cuối cùng thoát -> phòng đóng');
  const s1: any = await new Client('ws://localhost:2567').create('game', { name: 'Solo' }); s1.onMessage('fx', () => {});
  await sleep(150); s1.send('start'); await sleep(300);
  ok(s1.state.players.size === 6, 'solo: 1 người + 5 Bot');
  const sid2 = s1.roomId; await s1.leave(true); await sleep(600);
  ok(await gone(sid2), 'chơi với Bot, thoát -> ván kết thúc, Bot cũng thoát (phòng đóng)');
  const lb: any = await new Client('ws://localhost:2567').create('game', { name: 'Lobby' }); const lid = lb.roomId; await sleep(150);
  await lb.leave(true); await sleep(500); ok(await gone(lid), 'rời phòng chờ -> phòng đóng');
process.exit(process.exitCode ?? 0);
}; main();
