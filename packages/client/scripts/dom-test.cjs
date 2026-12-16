const fs = require('fs'), path = require('path');
const esbuild = require('esbuild'), { JSDOM } = require('jsdom');
 const root = path.join(__dirname, '..');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const stubs = {
  phaser: 'export default { AUTO: 0, Scale: { RESIZE: 1 }, Game: class { constructor(){ } registry = { set(){} }; scene = { add(){} } } };',
  './GameScene': 'export class GameScene {}',
  './net': `export const calls = []; globalThis.__netcalls = calls;
    export const send = (room, type, message) => { if (!room.connection?.isOpen) return false; room.send(type, message); return true; };
    globalThis.__rooms = []; const mk = (status, players, extra = {}) => ({ sessionId: 's1', state: Object.assign({ status, code: 'ABCD', host: 's1', isPublic: false, countdown: 0, players: { forEach(f) { players.forEach(p => f(p, p.id)); } } }, extra), connection: { isOpen: true }, onMessage() {}, onStateChange(f) { this._cb = f; globalThis.__rooms.push(this); }, onLeave() {}, send() {}, leave() {} });
    const me = { id: 's1', name: 'Tester', isBot: false, dead: false }, bots = [1,2,3].map(i => ({ id: 'b' + i, name: 'Bot ' + i, isBot: true, dead: false }));
    export const quickPlay = async (n) => { calls.push(['quick', n]); return mk('lobby', [me], { isPublic: true, countdown: 5 }); };
    export const createPrivate = async (n) => { calls.push(['create', n]); return mk('playing', [me, ...bots]); };
    export const joinCode = async (c, n) => { calls.push(['join', c, n]); return mk('playing', [me, { id: 's2', name: 'Ban', isBot: false, dead: false }, ...bots]); };
    export const leave = async () => { calls.push(['leave']); };
    export const restore = async () => null; export const leaveStore = () => {};`,
};
const plugin = { name: 'stub', setup(b) { b.onResolve({ filter: /^(phaser|\.\/GameScene|\.\/net)$/ }, a => ({ path: a.path, namespace: 'stub' })); b.onLoad({ filter: /.*/, namespace: 'stub' }, a => ({ contents: stubs[a.path], loader: 'js' })); } };
(async () => {
  const scaleBuild = await esbuild.build({ entryPoints: [root + '/src/pixelScale.ts'], bundle: true, write: false, format: 'iife', globalName: 'PixelScale' });
  const scaleApi = new Function(scaleBuild.outputFiles[0].text + '; return PixelScale;')();
  const logical = scaleApi.getLogicalViewport(390, 844, 2);
  ok(scaleApi.getPixelScale(390, 844, '') === 2, 'mobile view selects 2x pixel scale');
  ok(scaleApi.getPixelScale(1280, 720, '') === 3, 'desktop view selects 3x pixel scale from its short edge');
  ok(scaleApi.getPixelScale(320, 568, '?s=3') === 3, '?s=3 overrides automatic scale');
  ok(scaleApi.getPixelScale(1280, 720, '?ui=legacy') === 1 && logical.width === 195 && logical.height === 422, 'legacy uses native scale and logical size rounds up');

  const out = await esbuild.build({ entryPoints: [root + '/src/main.ts'], bundle: true, write: false, format: 'iife', plugins: [plugin], loader: { '.css': 'empty' }, absWorkingDir: root,
    define: { 'import.meta.env.VITE_SUPABASE_URL': 'undefined', 'import.meta.env.VITE_SUPABASE_ANON_KEY': 'undefined', 'import.meta.env.VITE_SERVER_URL': 'undefined' } });
  const html = fs.readFileSync(root + '/index.html', 'utf8').replace(/<script type="module".*?<\/script>/, '');
  const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'http://localhost/', pretendToBeVisual: true });
  const w = dom.window; w.matchMedia = () => ({ matches: false });
  w.localStorage.setItem('fe_profile', JSON.stringify({ shards: 0, owned: ['default'], equipped: 'default' }));
  const calls = []; // mock canvas 2D: chấp nhận mọi lệnh vẽ, ghi lại tên lệnh
  const mockCtx = new Proxy({}, { get: (t, k) => k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : (...a) => { calls.push(k); return { addColorStop() {} }; }, set: (t, k, v) => { t[k] = v; return true; } });
  w.HTMLCanvasElement.prototype.getContext = () => mockCtx; w.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,AAAA';
  let clock = 0; w.performance.now = () => (clock += 250); // tua nhanh: mỗi lần gọi +250ms => intro 9s chạy ~1-2s
  const warns = []; w.console.warn = (...a) => warns.push(a.join(' '));
  w.eval(out.outputFiles[0].text);
  const tick = (ms = 30) => new Promise(r => setTimeout(r, ms)), $ = id => w.document.getElementById(id);
  const until = async (f, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return true; await tick(20); } return false; };

  await tick();
  ok(!!$('go') && w.document.body.textContent.includes('Chạm để bắt đầu'), 'lần đầu: hiện màn "Chạm để bắt đầu"');
  $('go').click(); await tick();
  ok(!!w.document.getElementById('intro'), 'bấm bắt đầu -> intro chạy');
  ok(await until(() => !w.document.getElementById('intro') && !!$('q')), 'intro chạy hết timeline 9s rồi vào menu');
  const brandLogo = w.document.querySelector('canvas[data-brand-logo]');
  ok(!!brandLogo && brandLogo.width === 78 && brandLogo.height === 9, 'menu logo được vẽ từ ma trận pixel 78x9');
  ok(w.document.body.textContent.includes('Nhà thám hiểm'), 'profile skin cũ được nâng cấp sang Nhà thám hiểm');
  ok(warns.filter(x => x.includes('intro lỗi')).length === 0, 'không có lỗi khi vẽ intro');
  ok(calls.includes('drawImage') && calls.includes('fillRect') && !calls.includes('createRadialGradient') && !calls.includes('fillText'), 'intro dùng sprite bitmap và ánh sáng dither');
  ok(w.localStorage.getItem('fe_intro') === '1', 'lưu cờ đã xem intro (lần sau bỏ qua)');

  $('in').click(); await tick(60);
  ok(!!w.document.getElementById('intro'), 'nút "Xem lại intro" mở lại intro');
  $('skipIntro').click(); ok(await until(() => !w.document.getElementById('intro') && !!$('q'), 2000), 'nút Bỏ qua thoát intro, về menu');

  $('nm').value = 'Minh'; $('q').click(); await tick();
  ok(!!$('ok') && w.document.body.textContent.includes('Cách chơi'), 'lần đầu: hiện hướng dẫn trước khi vào game');
  ok(w.document.querySelectorAll('.how-card').length === 3 && w.document.querySelectorAll('.page-dot').length === 3, 'hướng dẫn chia thành ba trang vuốt');
  $('ok').click(); await tick(60);
  ok(!w.document.body.textContent.includes('Cannot read'), 'không còn lỗi "Cannot read properties of null"');
  ok(w.document.body.textContent.includes('Phòng chờ') && w.document.body.textContent.includes('ABCD'), 'vào phòng chờ sau khi bấm Đã hiểu');
  ok(w.localStorage.getItem('fe_name') === 'Minh' && w.localStorage.getItem('fe_tut') === '1', 'lưu tên + cờ đã xem hướng dẫn');

  // --- Thoát trận ---
  const text = () => w.document.body.textContent, hidden = () => w.document.getElementById('ui').classList.contains('hide');
  ok(!!$('lb'), 'phòng chờ có nút "Rời phòng"');
  const emoji = /\p{Extended_Pictographic}/u, fire = () => w.__rooms.forEach(r => r._cb && r._cb());
  const lbBtn = $('lb'), lobbyRoom = w.__rooms[w.__rooms.length - 1];
  lobbyRoom.state.countdown = 3.2; fire(); fire(); fire(); await tick(30);
  ok($('lb') === lbBtn, 'phòng chờ: nút KHÔNG bị thay mới khi server cập nhật (lỗi cũ làm click hụt)');
  ok($('cdw') && $('cdw').textContent.includes('4s'), 'phòng chờ: đếm ngược cập nhật tại chỗ');
  ok(!emoji.test(text()), 'phòng chờ không còn emoji');
  $('lb').click(); await tick(40);
  ok(w.__netcalls.some(c => c[0] === 'leave') && !!$('q'), 'Rời phòng -> gọi leave và về menu');
  $('sh').click(); await tick(40);
  const skinNames = [...w.document.querySelectorAll('.sk b')].map(e => e.textContent).join('|');
  ok(skinNames === 'Nhà thám hiểm|Người máy lửa|Thợ săn tuyết|Ông già tuyết', 'cửa hàng dùng đủ bốn skin mới');
  ok(!!w.document.querySelector('.sk [data-locked]'), 'cửa hàng: skin chưa đủ xu hiển thị trạng thái khóa');
  w.document.querySelector('.sk [data-locked]').click();
  ok($('err').textContent.includes('Cần 100 Ember Shards'), 'cửa hàng: chạm skin khóa hiện đúng số Ember Shards cần có');
  $('back').click(); await tick(30);
  $('nm').value = 'Minh'; $('c').click(); await tick(80);            // tạo phòng: chỉ có Bot, trạng thái playing
  ok(hidden() && w.document.getElementById('emotes').style.display === 'flex', 'vào trận: ẩn menu, hiện thanh emote/thoát');
  $('gm').click();
  ok($('gameMenu').style.display === 'flex' && $('gm').getAttribute('aria-expanded') === 'true', 'nút menu mở nhóm Cách chơi/Thoát trận');
  $('gm').click();
  ok($('gameMenu').style.display === 'none' && $('gm').getAttribute('aria-expanded') === 'false', 'nút menu đóng nhóm Cách chơi/Thoát trận');
  $('gm').click();
  $('lvb').click(); await tick();
  ok(text().includes('Thoát trận?') && text().includes('Bot cũng thoát'), 'chơi với Bot: cảnh báo "ván kết thúc, Bot cũng thoát"');
  fire(); fire(); fire(); await tick(60);
  ok(!hidden() && text().includes('Thoát trận?'), 'hộp "Thoát trận?" KHÔNG bị ẩn khi server cập nhật trạng thái (lỗi cũ)');
  ok(!emoji.test(text()) && w.document.querySelectorAll('img.ic').length >= 1, 'hộp thoát dùng icon pixel, không emoji');
  $('st').click(); await tick(); ok(hidden(), '"Ở lại chơi" đóng hộp xác nhận');
  $('hlp').click(); await tick(); ok(!hidden() && text().includes('Cách chơi'), 'bấm nút ? trong ván: hiện hướng dẫn');
  fire(); fire(); fire(); await tick(60);
  ok(!hidden() && text().includes('Cách chơi'), 'hướng dẫn KHÔNG bị ẩn khi server cập nhật trạng thái (lỗi cũ: nháy 1 cái rồi mất)');
  ok(w.document.querySelectorAll('img.ic').length >= 8 && !emoji.test(text()), 'hướng dẫn dùng icon pixel-art, không emoji');
  $('ok').click(); await tick(); ok(hidden(), 'nút Đóng đóng hướng dẫn');
  w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape' })); w.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape' })); await tick();
  ok(text().includes('Thoát trận?'), 'phím Esc mở hộp thoát trận');
  const before = w.__netcalls.filter(c => c[0] === 'leave').length; $('lv').click(); await tick(40);
  ok(w.__netcalls.filter(c => c[0] === 'leave').length === before + 1, '"Thoát" gọi leave (không kết nối lại)');
  const mkRoom = (players) => ({ sessionId: 's1', state: { status: 'playing', code: 'ABCD', host: 's1', isPublic: false, countdown: 0, players: { forEach(f) { players.forEach(p => f(p, p.id)); } } }, onMessage() {}, onStateChange() {}, onLeave() {}, send() {}, leave() {} });
  w.__onRoom(mkRoom([{ id: 's1', name: 'Tester', isBot: false, dead: false }, { id: 's2', name: 'Ban', isBot: false, dead: false }, { id: 'b1', name: 'Bot 1', isBot: true, dead: false }]));
  await tick(); $('lvb').click(); await tick();
  ok(text().includes('bị loại') && text().includes('đồng đội vẫn chơi tiếp'), 'có người chơi khác: cảnh báo "nhân vật bị loại, đồng đội chơi tiếp"');
  w.__onRoom(mkRoom([{ id: 's1', name: 'Tester', isBot: false, dead: false }, { id: 's2', name: 'Ban', isBot: false, dead: true }, { id: 'b1', name: 'Bot 1', isBot: true, dead: false }]));
  await tick(); $('lvb').click(); await tick();
  ok(text().includes('Bot cũng thoát'), 'người kia đã rời (chết) -> tính như chỉ còn Bot');
  process.exit(process.exitCode || 0);
})();
