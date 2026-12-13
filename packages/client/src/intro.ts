// Intro ~9 giây vẽ bằng canvas 2D (pixel-art có sẵn + âm thanh lo-fi). Chạm màn hình hoặc nút "Bỏ qua" để thoát.
import { audio } from './audio';
import { sampleCanvas, spriteCanvas } from './sprites';
import { FONT } from './theme';
import { getPixelScale } from './pixelScale';

const DUR = 9000;
const c01 = (x: number) => Math.min(1, Math.max(0, x));
const seg = (t: number, a: number, b: number) => { const x = c01((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const win = (t: number, a: number, b: number, c: number, d: number) => seg(t, a, b) * (1 - seg(t, c, d));

export function playIntro(): Promise<void> {
  return new Promise<void>((resolve) => {
    const reduced = !!matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const root = document.createElement('div'); root.id = 'intro';
    root.style.cssText = 'position:fixed;inset:0;z-index:50;background:#0a1030;touch-action:none;opacity:1';
    const cv = document.createElement('canvas'); cv.style.cssText = 'width:100%;height:100%;display:block;image-rendering:pixelated'; root.appendChild(cv);
    const caption = document.createElement('div');
    caption.style.cssText = `position:absolute;top:18%;left:5%;width:90%;text-align:center;color:#f4f8fb;font:700 32px ${FONT};line-height:1.25;text-shadow:2px 2px 0 #151322;pointer-events:none`;
    root.appendChild(caption);
    const skip = document.createElement('button'); skip.id = 'skipIntro'; skip.textContent = 'Bỏ qua >';
    skip.style.cssText = `position:absolute;right:max(14px,env(safe-area-inset-right));bottom:max(14px,env(safe-area-inset-bottom));min-width:88px;min-height:44px;background:#2d3a63;color:#f4f8fb;border:0;border-radius:0;padding:8px 16px;font:700 16px ${FONT};box-shadow:inset -3px -3px 0 #1b2440,inset 3px 3px 0 #526b89,0 0 0 3px #151322`;
    root.appendChild(skip); document.body.appendChild(root);

    const ctx = cv.getContext('2d')!, dpr = Math.min(2, window.devicePixelRatio || 1);
    let W = 0, H = 0, S = 2, ground: CanvasPattern | null = null; const spr: Record<string, HTMLCanvasElement> = {};
    const snow = Array.from({ length: reduced ? 0 : 80 }, () => ({ x: Math.random(), y: Math.random(), v: 0.04 + Math.random() * 0.08, r: Math.random() < 0.3 ? 2 : 1 }));
    const embers: { x: number; y: number; vx: number; vy: number; l: number }[] = [];
    const layout = () => {
      W = window.innerWidth; H = window.innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      S = getPixelScale(W, H, location.search);
      for (const k of ['tree', 'hearth', 'flame', 'skin_robot', 'skin_hunter', 'skin_snowman']) spr[k] = spriteCanvas(k, S);
      spr.logo = sampleCanvas('logo', S);
      const tile = spriteCanvas('ground', S);
      const g = document.createElement('canvas'); g.width = tile.width; g.height = tile.height; g.getContext('2d')!.drawImage(tile, 0, 0);
      ground = ctx.createPattern(g, 'repeat');
    };
    layout(); window.addEventListener('resize', layout);

    const t0 = performance.now(); let last = t0, lastDraw = t0, done = false, raf = 0; const fired = new Set<string>();
    const once = (k: string, at: number, t: number, fn: () => void) => { if (t >= at && !fired.has(k)) { fired.add(k); fn(); } };
    const finish = () => {
      if (done) return; done = true; cancelAnimationFrame(raf); window.removeEventListener('resize', layout);
      root.style.transition = 'opacity .3s'; root.style.opacity = '0'; setTimeout(() => { root.remove(); resolve(); }, 300);
    };
    const draw = (t: number, dt: number) => {
      const cx = W / 2, cy = H * 0.52, m = Math.min(W, H), snap = (n: number) => Math.round(n / S) * S;
      const shake = !reduced && t > 4400 && t < 5100 ? S : 0;
      ctx.setTransform(dpr, 0, 0, dpr, shake ? snap((Math.random() - 0.5) * shake) * dpr : 0, shake ? snap((Math.random() - 0.5) * shake) * dpr : 0);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#1b2247'; ctx.fillRect(0, 0, W, H);
      if (ground) { ctx.fillStyle = ground; ctx.fillRect(0, 0, W, H); }
      const phase = t > 7000 ? 3 : t > 4500 ? 2 : t > 2800 ? 1 : 0;
      ctx.globalAlpha = [0.08, 0.14, 0.22, 0.32][phase];
      ctx.fillStyle = ['#27335d', '#1b2247', '#27335d', '#151322'][phase];
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
      const f = 0.2 + 0.8 * seg(t, 600, 2600);
      const R = Math.max(S * 2, snap(m * 0.42 * seg(t, 700, 2800)));
      const bayer = [[0, 2], [3, 1]];
      for (let y = -R; y <= R; y += S) {
        for (let x = -R; x <= R; x += S) {
          const distance = Math.hypot(x, y) / R;
          if (distance > 1) continue;
          const tier = Math.floor((1 - distance) * 4);
          if (bayer[Math.abs(Math.round(y / S)) % 2][Math.abs(Math.round(x / S)) % 2] >= tier) continue;
          ctx.fillStyle = tier >= 3 ? '#ffd36a' : tier >= 2 ? '#e89a4a' : '#526b89';
          ctx.globalAlpha = 0.72 * f;
          ctx.fillRect(snap(cx + x), snap(cy + y), S, S);
        }
      }
      ctx.globalAlpha = 1;
      for (const [fx, fy] of [[0.12, 0.3], [0.86, 0.32], [0.2, 0.8], [0.9, 0.76], [0.5, 0.14], [0.06, 0.55]]) {
        ctx.drawImage(spr.tree, snap(fx * W - spr.tree.width / 2), snap(fy * H - spr.tree.height));
      }
      ctx.globalAlpha = seg(t, 500, 1200);
      ctx.drawImage(spr.hearth, snap(cx - spr.hearth.width / 2), snap(cy - spr.hearth.height * 0.3));
      ctx.globalAlpha = 1;
      const d = m * 0.17;
      [['skin_robot', -d, d * 0.3], ['skin_hunter', d, d * 0.3], ['skin_snowman', 0, d * 0.95]].forEach(([k, ox, oy], i) => {
        ctx.globalAlpha = seg(t, 2000 + i * 350, 2800 + i * 350);
        const s = spr[k as string], bob = reduced ? 0 : snap(Math.sin(t / 260 + i * 2) * S);
        ctx.drawImage(s, snap(cx + (ox as number) - s.width / 2), snap(cy + (oy as number) - s.height + bob));
      }); ctx.globalAlpha = 1;
      if (t >= 600) ctx.drawImage(spr.flame, snap(cx - spr.flame.width / 2), snap(cy - spr.flame.height + S * 2));
      // tàn lửa
      if (!reduced && f > 0.4 && embers.length < 60 && Math.random() < 0.5) embers.push({ x: snap(cx + (Math.random() - 0.5) * S * 5), y: snap(cy - S * 4), vx: (Math.random() - 0.5) * 12, vy: -(20 + Math.random() * 35), l: 1 });
      for (let i = embers.length - 1; i >= 0; i--) {
        const e = embers[i]; e.x += e.vx * dt; e.y += e.vy * dt; e.l -= dt * 0.9; if (e.l <= 0) { embers.splice(i, 1); continue; }
        ctx.globalAlpha = e.l; ctx.fillStyle = '#ffd36a'; ctx.fillRect(snap(e.x), snap(e.y), S, S);
      } ctx.globalAlpha = 1;
      // đôi mắt Bóng Đêm
      for (let k = 0; k < 6; k++) {
        const ang = k * Math.PI / 3 + 0.5, rad = R * (1.02 - 0.18 * seg(t, 4600, 7200));
        const a = seg(t, 4400 + k * 130, 4800 + k * 130) * (Math.sin(t / 400 + k * 3) > 0.92 ? 0.15 : 1) * (1 - seg(t, 7800, 8300));
        if (a <= 0.01 || R < 10) continue;
        const ex = snap(cx + Math.cos(ang) * rad * 1.15), ey = snap(cy + Math.sin(ang) * rad * 0.8);
        ctx.globalAlpha = a; ctx.fillStyle = '#8a6bc4';
        ctx.fillRect(ex - S * 2, ey, S, S); ctx.fillRect(ex + S, ey, S, S);
      }
      // tuyết
      ctx.fillStyle = '#f4f8fb'; ctx.globalAlpha = 0.8;
      for (const s of snow) { s.y += s.v * dt; s.x -= s.v * 0.35 * dt; if (s.y > 1) { s.y = 0; s.x = Math.random(); } if (s.x < 0) s.x = 1; ctx.fillRect(snap(s.x * W), snap(s.y * H), S, S); }
      ctx.globalAlpha = 1;
      const firstCaption = win(t, 4800, 5400, 6200, 6600), secondCaption = win(t, 6600, 7100, 7700, 8000);
      const a3 = seg(t, 8000, 8400);
      const line = firstCaption > 0.01 ? 'Đêm Dài đã đến.' : secondCaption > 0.01 ? 'Giữ lửa. Đến bình minh.' : a3 > 0.01 ? 'Bão Tuyết & Lửa Trại' : '';
      if (caption.textContent !== line) caption.textContent = line;
      caption.style.opacity = String(firstCaption || secondCaption || (a3 * seg(t, 8200, 8600)));
      caption.style.fontSize = `${Math.max(16, Math.floor(Math.min(W / 9, 40)))}px`;
      caption.style.top = a3 > 0.01 ? `${Math.round((H * 0.18 + spr.logo.height + 8) / S) * S}px` : `${Math.round(H * 0.2 / S) * S}px`;
      if (a3 > 0.01) {
        ctx.globalAlpha = a3;
        ctx.drawImage(spr.logo, snap(cx - spr.logo.width / 2), snap(H * 0.18));
        ctx.globalAlpha = 1;
      }
      once('ignite', 600, t, () => audio.ignite()); once('growl', 4400, t, () => audio.growl()); once('chime', 8000, t, () => audio.chime());
    };

    const frame = () => {
      if (done) return;
      const now = performance.now(), t = now - t0, dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (now - lastDraw < 1000 / 30) { raf = requestAnimationFrame(frame); return; }
      lastDraw = now;
      try { draw(t, dt); } catch (e) { console.warn('intro lỗi, bỏ qua', e); finish(); return; } // không bao giờ để người chơi kẹt ở intro
      if (t >= DUR) { finish(); return; }
      raf = requestAnimationFrame(frame);
    };
    root.addEventListener('pointerdown', finish); skip.addEventListener('click', finish);
    setTimeout(finish, DUR + 3000);
    raf = requestAnimationFrame(frame);
  });
}
