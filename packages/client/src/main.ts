import type Phaser from 'phaser';
import type { Room } from 'colyseus.js';
import { EMOTES, SKINS } from '@fe/shared';
import type { GameScene } from './GameScene';
import { audio } from './audio';
import * as net from './net';
import * as profile from './profile';
import { ico, previewCanvas, sampleCanvas } from './sprites';
import { loadFonts } from './theme';
import { getLogicalViewport, getPixelScale } from './pixelScale';
import '@fontsource/quicksand/latin-500.css';
import '@fontsource/quicksand/latin-600.css';
import '@fontsource/quicksand/latin-700.css';
import '@fontsource/quicksand/latin-ext-500.css';
import '@fontsource/quicksand/latin-ext-600.css';
import '@fontsource/quicksand/latin-ext-700.css';
import '@fontsource/quicksand/vietnamese-500.css';
import '@fontsource/quicksand/vietnamese-600.css';
import '@fontsource/quicksand/vietnamese-700.css';
import { playIntro } from './intro';

const ui = document.getElementById('ui')!, bar = document.getElementById('emotes')!;
const frameUrl = '/art/frame.png';
let game: Phaser.Game | null = null, current: Room | null = null, gameLoading: Promise<void> | null = null;
const getGame = () => game;
const legacyUi = new URLSearchParams(location.search).get('ui') === 'legacy';
document.body.classList.toggle('legacy-ui', legacyUi);
document.documentElement.style.setProperty('--pixel', `${getPixelScale(window.innerWidth, window.innerHeight, location.search)}px`);
document.documentElement.style.setProperty('--frame-image', `url("${frameUrl}")`);
const $ = (h: string) => { ui.innerHTML = `<div class="card">${h}</div>`; ui.classList.remove('hide'); drawBrandLogos(); };
const q = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
addEventListener('pointerdown', () => audio.start(), { once: true });
addEventListener('keydown', () => audio.start(), { once: true });

function drawBrandLogos() {
  const scale = getPixelScale(window.innerWidth, window.innerHeight, location.search);
  ui.querySelectorAll<HTMLCanvasElement>('canvas[data-brand-logo]').forEach(canvas => {
    const logo = sampleCanvas('logo');
    canvas.width = logo.width; canvas.height = logo.height;
    canvas.style.width = `${logo.width * scale}px`; canvas.style.height = `${logo.height * scale}px`;
    canvas.getContext('2d')!.drawImage(logo, 0, 0);
  });
}

function drawPreviews() {
  const scale = getPixelScale(window.innerWidth, window.innerHeight, location.search);
  ui.querySelectorAll<HTMLCanvasElement>('canvas[data-s]').forEach(c => { const src = previewCanvas(c.dataset.s!, scale); c.width = src.width; c.height = src.height; c.getContext('2d')!.drawImage(src, 0, 0); });
}
const skinName = (id: string) => SKINS.find(s => s.id === id)?.name ?? id;

function howto(onClose: () => void, ingame = false) {
  const row = (icon: string, html: string) => `<p>${ico(icon, 3)}<span>${html}</span></p>`;
  $(`<h1>${ico('question', 4)} Cách chơi</h1><div class="how" aria-label="Các trang hướng dẫn">
    <article class="how-card"><h2>Thu thập &amp; giữ lửa</h2>
      ${row('target', '<b>Mục tiêu:</b> giữ đống lửa cháy suốt <b>8 phút</b>. Quái bóng đêm sẽ tìm cách dập lửa.')}
      ${row('wood', '<b>Thêm củi:</b> đứng cạnh cây thông để chặt, mang gỗ ra đống lửa để bỏ vào.')}</article>
    <article class="how-card"><h2>Nấu súp &amp; sinh tồn</h2>
      ${row('snow', '<b>Giữ ấm:</b> ở trong vùng sáng quanh lửa. Ra xa sẽ lạnh dần; về 0 là bị đóng băng, đồng đội có thể rã đông bạn.')}
      ${row('bowl', '<b>Nấu súp:</b> hái quả, bỏ 2 quả vào nồi, lấy súp rồi bấm <b>Ăn</b> để hồi sức.')}
      ${row('torch', '<b>Đánh quái:</b> lấy đuốc gần lửa để vụt quái; nút <b>Ném</b> dùng đá lửa tấn công từ xa.')}</article>
    <article class="how-card"><h2>Điều khiển &amp; hợp tác</h2>
      ${row('phone', '<b>Điện thoại:</b> kéo bên trái để di chuyển; đứng yên cạnh vật thể để tự tương tác. Các nút Ăn, Đuốc, Ném và Ping nằm bên phải.')}
      ${row('bubble', '<b>Ping:</b> báo cho đồng đội Cần củi, Nấu súp, Thủ nhà hoặc Cứu tôi.')}
      ${row('keys', '<b>Máy tính:</b> WASD đi, giữ E tương tác, F ăn, Space đuốc, click ném đá, giữ Q để Ping, phím 1-4 emote, Esc thoát trận.')}</article>
    </div>${ingame ? '<p class="how-note">Ván đấu vẫn đang chạy phía sau.</p>' : ''}
    <div class="page-dots" aria-label="Chọn trang">${[0, 1, 2].map(i => `<button class="page-dot" data-page="${i}" aria-label="Trang ${i + 1}" aria-current="${i === 0 ? 'true' : 'false'}"></button>`).join('')}</div>
    <button class="primary" id="ok">${ingame ? 'Đóng' : 'Đã hiểu, chơi thôi!'}</button>`);
  ui.querySelector('.card')?.classList.add('how-screen');
  const track = ui.querySelector<HTMLElement>('.how');
  const dots = Array.from(ui.querySelectorAll<HTMLButtonElement>('.page-dot'));
  const setPage = (index: number) => dots.forEach((dot, i) => dot.setAttribute('aria-current', String(i === index)));
  dots.forEach((dot, index) => dot.onclick = () => track?.scrollTo({ left: index * (track.clientWidth + 8), behavior: 'smooth' }));
  track?.addEventListener('scroll', () => setPage(Math.round(track.scrollLeft / (track.clientWidth + 8))), { passive: true });
  q('ok').onclick = () => { localStorage.setItem('fe_tut', '1'); onClose(); };
}

function menu(err = '') {
  const pf = profile.get(), saved = localStorage.getItem('fe_name') || '', qs = new URLSearchParams(location.search).get('room') || '';
  $(`<h1 class="wordmark" aria-label="Frost &amp; Ember"><canvas data-brand-logo aria-hidden="true"></canvas></h1>
    <p class="tagline">Bão tuyết &amp; lửa trại</p>
    <div class="identity"><canvas data-s="${pf.equipped}"></canvas><div>${skinName(pf.equipped)}<br>${ico('shard', 2)} ${pf.shards} Ember Shards${profile.online ? '' : ' <span class="dim">(offline)</span>'}</div></div>
    <input id="nm" maxlength="14" placeholder="Tên của bạn" value="${saved}" aria-label="Tên của bạn">
    <div id="err" role="status" aria-live="polite">${err}</div>
    <div class="menu-actions"><button class="primary" id="q">Chơi ngay</button><button class="alt" id="c">Tạo phòng riêng</button>
    <div class="room-entry"><input id="cd" maxlength="4" placeholder="Mã phòng" value="${qs}" aria-label="Mã phòng"><button class="alt" id="j">Vào phòng</button></div></div>
    <div class="menu-links"><button class="alt small-action" id="sh">${ico('shard', 2)} Cửa hàng</button><button class="alt small-action" id="hw">${ico('question', 2)} Cách chơi</button><button class="alt small-action" id="in">${ico('film', 2)} Xem intro</button></div>`);
  drawPreviews();
  // Đọc giá trị TRƯỚC khi run() thay DOM bằng màn hình "Đang kết nối…"
  const name = () => { const v = q<HTMLInputElement>('nm').value.trim() || 'Gấu'; localStorage.setItem('fe_name', v); return v; };
  const run = async (f: () => Promise<Room>) => { try { $('<h1>Đang kết nối…</h1>'); onRoom(await f()); } catch (e: any) { menu(e?.message || 'Không kết nối được'); } };
  const go = (f: () => Promise<Room>) => { if (localStorage.getItem('fe_tut')) void run(f); else howto(() => void run(f)); }; // lần đầu: xem hướng dẫn
  q('q').onclick = () => { const n = name(); go(() => net.quickPlay(n)); };
  q('c').onclick = () => { const n = name(); go(() => net.createPrivate(n)); };
  q('j').onclick = () => { const n = name(), code = q<HTMLInputElement>('cd').value; go(() => net.joinCode(code, n)); };
  q('hw').onclick = () => howto(() => menu());
  q('in').onclick = async () => { audio.start(); await playIntro(); menu(); };
  q('sh').onclick = () => shop();
  if (qs.length === 4 && saved) run(() => net.joinCode(qs, saved));
}

function shop(msg = '') {
  const pf = profile.get();
  $(`<h1>${ico('shard', 4)} Cửa hàng skin</h1><div class="dim">${ico('shard', 2)} ${pf.shards} Ember Shards</div><div class="grid">${SKINS.map(s => {
    const own = pf.owned.includes(s.id);
    const affordable = pf.shards >= s.price;
    return `<div class="sk"><canvas data-s="${s.id}"></canvas><b>${s.name}</b>${own ? (pf.equipped === s.id ? '<button class="green" disabled>✓ Đang dùng</button>' : `<button data-eq="${s.id}">Chọn</button>`) : affordable ? `<button data-buy="${s.id}">${ico('shard', 2)} Mua · ${s.price}</button>` : `<button data-locked="${s.price}" aria-label="Khóa, cần ${s.price} Ember Shards">${ico('shard', 2)} Khóa · ${s.price}</button>`}</div>`;
  }).join('')}</div><div id="err">${msg}</div><button class="alt" id="back">Quay lại</button>`);
  drawPreviews();
  ui.querySelectorAll<HTMLElement>('[data-buy]').forEach(b => b.onclick = async () => shop(await profile.buy(b.dataset.buy!)));
  ui.querySelectorAll<HTMLElement>('[data-locked]').forEach(b => b.onclick = () => { q('err').textContent = `Cần ${b.dataset.locked} Ember Shards`; });
  ui.querySelectorAll<HTMLElement>('[data-eq]').forEach(b => b.onclick = async () => shop(await profile.equip(b.dataset.eq!)));
  q('back').onclick = () => menu();
}

function summary(room: Room, m: any) {
  bar.style.display = 'none';
  const me = m.rows.find((r: any) => r.sid === room.sessionId); if (me) void profile.afterMatch(me.shards);
  const rows = [...m.rows].sort((a: any, b: any) => (b.wood + b.thaw * 3 + b.kills + b.soups) - (a.wood + a.thaw * 3 + a.kills + a.soups));
  $(`<h1>${ico(m.result === 'win' ? 'flame' : 'snow', 4)} ${m.result === 'win' ? 'Sống sót qua đêm!' : 'Lửa đã tắt'}</h1><div class="dim">Thời gian sống sót · ${Math.floor(m.t / 60)}:${String(m.t % 60).padStart(2, '0')}</div>
    <div class="summary-table"><table><tr><th></th><th>Tên</th><th>${ico('wood', 2)}</th><th>${ico('snow', 2)}</th><th>${ico('ghost', 2)}</th><th>${ico('bowl', 2)}</th><th>${ico('shard', 2)}</th></tr>${rows.map((r: any) =>
      `<tr class="${r.sid === room.sessionId ? 'me' : ''}"><td><canvas data-s="${r.skin}" style="width:24px"></canvas></td><td>${r.name}${r.isBot ? ' [BOT]' : r.left ? ' (đã rời)' : ''}<div class="ttl">${r.title}</div></td><td>${r.wood}</td><td>${r.thaw}</td><td>${r.kills}</td><td>${r.soups}</td><td>${r.isBot ? '-' : r.left ? ico('door', 2) : '+' + r.shards}</td></tr>`).join('')}</table></div>
    <button class="primary" id="again">Chơi lại</button>`);
  drawPreviews(); net.leaveStore(); q('again').onclick = () => { location.href = location.pathname; };
}

function confirmLeave(room: Room) {
  let others = false; (room.state as any).players.forEach((p: any, id: string) => { if (id !== room.sessionId && !p.isBot && !p.dead) others = true; });
  $(`<h1>${ico('door', 4)} Thoát trận?</h1><p style="margin:0">${others
    ? 'Nhân vật của bạn sẽ <b>bị loại</b>; đồng đội vẫn chơi tiếp đến hết trận.'
    : 'Bạn đang chơi với Bot: ván đấu sẽ <b>kết thúc</b> và Bot cũng thoát.'}<br><span class="dim">Thoát giữa trận sẽ không nhận Ember Shards. Ván vẫn đang chạy phía sau.</span></p>
    <button id="lv">Thoát</button><button class="alt" id="st">Ở lại chơi</button>`);
  q('lv').onclick = async () => { await net.leave(room); location.href = location.pathname; };
  q('st').onclick = () => ui.classList.add('hide');
}
addEventListener('keydown', (e) => { // Esc: mở/đóng hộp thoát trận
  if (e.key !== 'Escape' || !current || bar.style.display !== 'flex') return;
  if (ui.classList.contains('hide')) confirmLeave(current); else ui.classList.add('hide');
});

function onRoom(room: Room) {
  current = room;
  const st: any = room.state;
  room.onMessage('summary', (m: any) => summary(room, m));
  // QUAN TRỌNG: onStateChange bắn ~20 lần/giây. Chỉ phản ứng khi có chuyển trạng thái, và phòng chờ chỉ cập nhật tại chỗ,
  // nếu không hộp thoại (hướng dẫn / thoát trận) sẽ bị ẩn ngay lần cập nhật kế tiếp và nút bị thay mới giữa lúc bấm.
  let started = false, lobbyKey = '';
  const lobby = () => {
    const isHost = st.host === room.sessionId, key = `${st.isPublic}|${isHost}`;
    if (lobbyKey !== key || !document.getElementById('pl')) {
      lobbyKey = key;
      $(`<h1>Phòng chờ</h1><div class="code">${st.code}</div><div class="dim">Chia sẻ mã phòng · ${location.origin}/?room=${st.code}</div>
        <div id="pl"></div><div class="dim">Chỗ trống sẽ được lấp bằng Bot</div>
        ${st.isPublic ? '<div class="dim" id="cdw"></div>' : isHost ? '<button class="primary" id="s">Bắt đầu</button>' : '<div class="dim">Chờ chủ phòng bắt đầu...</div>'}
        <button class="alt" id="lb">Rời phòng</button>`);
      q('lb').onclick = async () => { await net.leave(room); current = null; menu(); };
      const b = document.getElementById('s'); if (b) b.onclick = () => net.send(room, 'start');
    }
    const names: string[] = []; st.players?.forEach((p: any) => names.push(p.name));
    const html = names.map(n => `<div>${ico('flame', 2)} ${n}</div>`).join(''), pl = q('pl');
    if (pl.innerHTML !== html) pl.innerHTML = html;
    const cd = document.getElementById('cdw'), t = `Bắt đầu sau ${Math.ceil(st.countdown)}s...`;
    if (cd && cd.textContent !== t) cd.textContent = t;
  };
  const render = () => {
    if (current !== room) return; // phòng đã rời/được thay: bỏ qua mọi cập nhật còn sót
    if (st.status === 'lobby') lobby();
    else if (st.status === 'playing' && !started) {
      started = true;
      $('<h1>Đang tải thế giới...</h1>');
      void startGame(room).then(() => {
        ui.classList.add('hide');
        bar.style.display = 'flex';
      }).catch((error: unknown) => {
        console.error('Không thể tải game', error);
        menu('Không thể tải trận. Vui lòng thử lại.');
      });
    }
  };
  bar.innerHTML = `<div class="row"><button id="emo" aria-label="Biểu cảm">${ico('heart', 2)}</button><button id="gm" aria-label="Menu" aria-expanded="false">${ico('menu', 2)}</button><button id="fs" aria-label="Toàn màn hình">${ico('corners', 2)}</button></div>
    <div class="row" id="gameMenu" style="display:none"><button id="hlp" aria-label="Cách chơi" title="Cách chơi">${ico('question', 2)}</button><button id="lvb" aria-label="Thoát trận" title="Thoát trận">${ico('door', 2)}</button></div>
    <div class="row" id="emoRow" style="display:none">${EMOTES.map((id, i) => `<button data-i="${i}">${ico(id, 2)}</button>`).join('')}</div>`;
  q('emo').onclick = () => { const r = q('emoRow'); r.style.display = r.style.display === 'none' ? 'flex' : 'none'; };
  q('gm').onclick = () => {
    const menu = q('gameMenu'), open = menu.style.display !== 'flex';
    menu.style.display = open ? 'flex' : 'none';
    q('gm').setAttribute('aria-expanded', String(open));
  };
  bar.querySelectorAll<HTMLElement>('button[data-i]').forEach(b => b.onclick = () => { net.send(room, 'emote', { i: Number(b.dataset.i) }); q('emoRow').style.display = 'none'; });
  q('lvb').onclick = () => { q('gameMenu').style.display = 'none'; q('gm').setAttribute('aria-expanded', 'false'); confirmLeave(room); };
  q('hlp').onclick = () => { q('gameMenu').style.display = 'none'; q('gm').setAttribute('aria-expanded', 'false'); howto(() => ui.classList.add('hide'), true); };
  q('fs').onclick = () => { void document.documentElement.requestFullscreen?.().catch(() => {}); };
  room.onStateChange(render); render();
}
(window as any).__onRoom = onRoom;

const keepAwake = async () => { try { await (navigator as any).wakeLock?.request('screen'); } catch { /* không hỗ trợ */ } };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && game) { void keepAwake(); audio.start(); } });

async function startGame(room: Room) {
  if (game) { game.registry.set('room', room); return; }
  if (gameLoading) { await gameLoading; getGame()?.registry.set('room', room); return; }
  gameLoading = (async () => {
    const [{ default: PhaserRuntime }, { GameScene: Scene }] = await Promise.all([import('phaser'), import('./GameScene')]);
    const existingGame = getGame();
    if (existingGame) { existingGame.registry.set('room', room); return; }
    void keepAwake();
    const pixelScale = getPixelScale(window.innerWidth, window.innerHeight, location.search);
    const size = getLogicalViewport(window.innerWidth, window.innerHeight, pixelScale);
    game = new PhaserRuntime.Game({
      type: PhaserRuntime.AUTO, backgroundColor: '#dfe8ee', parent: 'game', pixelArt: true, roundPixels: true,
      scale: { mode: PhaserRuntime.Scale.NONE, width: size.width, height: size.height, zoom: pixelScale, autoRound: true },
      input: { activePointers: 3 }, disableContextMenu: true, fps: { target: 60 }, banner: false,
      scene: [], callbacks: { preBoot: (g) => { g.registry.set('room', room); g.registry.set('pixelScale', pixelScale); } },
    });
    game.scene.add('game', Scene, true);
  })();
  try { await gameLoading; } finally { gameLoading = null; }
}
let resizeTimer = 0;
window.addEventListener('resize', () => {
  const scale = getPixelScale(window.innerWidth, window.innerHeight, location.search);
  document.documentElement.style.setProperty('--pixel', `${scale}px`);
  drawBrandLogos(); drawPreviews();
  if (!game) return;
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    if (!game) return;
    const pixelScale = getPixelScale(window.innerWidth, window.innerHeight, location.search);
    const size = getLogicalViewport(window.innerWidth, window.innerHeight, pixelScale);
    game.registry.set('pixelScale', pixelScale);
    if (game.scene.isActive('game')) (game.scene.getScene('game') as GameScene).setPixelScale(pixelScale);
    game.scale.setZoom(pixelScale).resize(size.width, size.height);
  }, 150);
});

// Lần đầu: màn "Chạm để bắt đầu" (để trình duyệt cho phép âm thanh) -> intro ~9s -> menu
function splash(): Promise<void> {
  return new Promise(res => { $(`<h1 class="wordmark" aria-label="Frost &amp; Ember"><canvas data-brand-logo aria-hidden="true"></canvas></h1><button id="go">Chạm để bắt đầu</button>`); q('go').onclick = () => { audio.start(); res(); }; });
}
void (async () => {
  await Promise.all([profile.init(), loadFonts()]);
  const r = await net.restore(); if (r) { onRoom(r); return; }
  if (!localStorage.getItem('fe_intro')) { await splash(); await playIntro(); localStorage.setItem('fe_intro', '1'); }
  menu();
})();
