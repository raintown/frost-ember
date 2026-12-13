// Điều khiển cảm ứng kiểu pixel: joystick nổi (nửa trái) + nút vuông có icon pixel-art (bên phải). Theo dõi từng ngón (pointer id).
import Phaser from 'phaser';
import { pxBox, pxButton } from './px';
export type Act = 'eat' | 'torch' | 'throw' | 'ping';
interface Btn { x: number; y: number; r: number; on: boolean }
type ButtonColors = [number, number, number];

export class TouchControls {
  joy = { x: 0, y: 0 }; eHeld = false;
  private jid = -1; private eid = -1; private ox = 0; private oy = 0; private active = false;
  private g: Phaser.GameObjects.Graphics; private b: Record<string, Btn> = {};
  private ic: Record<string, Phaser.GameObjects.Image> = {}; private cap: Record<string, HTMLElement> = {};
  private static DEFS: [string, string, string][] = [['e', 'hand', ''], ['eat', 'bowl', 'Ăn'], ['torch', 'torch', 'Đuốc'], ['throw', 'target', 'Ném'], ['ping', 'bubble', 'Ping']];
  private static COLORS: Record<string, ButtonColors> = {
    eat: [0x2f5a45, 0x8fbf7a, 0x1f3d34],
    torch: [0xb4502a, 0xffd36a, 0x7a2e1a],
    throw: [0x526b89, 0xdfe8ee, 0x27335d],
    ping: [0x5b3f8c, 0x8a6bc4, 0x2f2250],
  };

  constructor(private s: Phaser.Scene, private fire: (a: Act) => void, public enabled: boolean) {
    const textLayer = document.getElementById('game-text')!;
    this.g = s.add.graphics().setScrollFactor(0).setDepth(205);
    for (const [k, icon, cap] of TouchControls.DEFS) {
      this.b[k] = { x: 0, y: 0, r: 40, on: true };
      this.ic[k] = s.add.image(0, 0, 'ic_' + icon).setScrollFactor(0).setDepth(206).setVisible(enabled);
      const label = document.createElement('span');
      label.className = 'game-control-label';
      label.dataset.control = k;
      label.textContent = cap;
      label.hidden = !enabled || !cap;
      textLayer.appendChild(label);
      this.cap[k] = label;
    }
    this.layout();
  }

  layout() {
    const w = this.s.scale.width, h = this.s.scale.height;
    const pixelScale = (this.s as Phaser.Scene & { pixelScale?: number }).pixelScale || 1;
    const rootStyle = getComputedStyle(document.documentElement);
    const safeRight = Number.parseFloat(rootStyle.getPropertyValue('--safe-right')) || 0;
    const safeBottom = Number.parseFloat(rootStyle.getPropertyValue('--safe-bottom')) || 0;
    const R = 12, S = 9, gap = 8, edge = 16, caption = 18, labelGap = 3;
    const ex = w - (edge + safeRight) / pixelScale - R;
    const ey = h - (edge + safeBottom + caption + labelGap) / pixelScale - R;
    const D = R + S + gap;
    const put = (k: string, x: number, y: number, r: number) => {
      Object.assign(this.b[k], { x, y, r });
      this.ic[k].setPosition(x, y - (k === 'e' ? 0 : 3)).setScale(k === 'e' ? 2 : 1);
      this.cap[k].style.left = `${x * pixelScale}px`;
      this.cap[k].style.top = `${(y + r) * pixelScale + (k === 'e' ? 6 : 0)}px`;
    };
    put('e', ex, ey, R); put('eat', ex - D, ey + R * 0.15, S); put('torch', ex - D, ey - D, S);
    put('throw', ex, ey - D, S); put('ping', ex - D - S * 1.85 - 8, ey + R * 0.15, S);
  }

  /** on: bật/tắt (mờ) từng nút; prompt: nhãn dưới nút chính; torchCap: nhãn nút đuốc */
  setState(on: Partial<Record<string, boolean>>, prompt: string, torchCap: string) {
    for (const k in on) this.b[k].on = !!on[k];
    this.setCaption('e', prompt);
    this.setCaption('torch', torchCap);
  }

  private setCaption(key: string, text: string) {
    const label = this.cap[key];
    if (label.textContent !== text) label.textContent = text;
    label.hidden = !this.enabled || !text;
  }

  down(ptr: Phaser.Input.Pointer): boolean {
    if (!this.enabled) return false;
    for (const k in this.b) {
      const b = this.b[k];
      const hitRadius = b.r + 6 / ((this.s as Phaser.Scene & { pixelScale?: number }).pixelScale || 1);
      if (Math.abs(ptr.x - b.x) < hitRadius && Math.abs(ptr.y - b.y) < hitRadius) {
        if (!b.on) return true;
        navigator.vibrate?.(8);
        if (k === 'e') { this.eid = ptr.id; this.eHeld = true; } else this.fire(k as Act);
        return true;
      }
    }
    if (ptr.x < this.s.scale.width * 0.62 && this.jid < 0) { this.jid = ptr.id; this.ox = ptr.x; this.oy = ptr.y; this.active = true; this.joy.x = this.joy.y = 0; return true; }
    return false;
  }
  move(ptr: Phaser.Input.Pointer) {
    if (ptr.id !== this.jid) return;
    const pixelScale = (this.s as Phaser.Scene & { pixelScale?: number }).pixelScale || 1;
    let x = (ptr.x - this.ox) / (50 / pixelScale), y = (ptr.y - this.oy) / (50 / pixelScale); const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; } else if (l < 0.15) { x = y = 0; }
    this.joy.x = x; this.joy.y = y;
  }
  up(ptr: Phaser.Input.Pointer) {
    if (ptr.id === this.jid) { this.jid = -1; this.active = false; this.joy.x = this.joy.y = 0; }
    if (ptr.id === this.eid) { this.eid = -1; this.eHeld = false; }
  }
  reset() { this.jid = this.eid = -1; this.active = false; this.eHeld = false; this.joy.x = this.joy.y = 0; }

  draw() {
    const g = this.g, pixelScale = (this.s as Phaser.Scene & { pixelScale?: number }).pixelScale || 1; g.clear(); if (!this.enabled) return;
    for (const k in this.b) {
      const b = this.b[k], held = k === 'e' && this.eHeld, a = 1;
      if (k === 'e') pxButton(g, b.x, b.y + (held ? 2 : 0), b.r, held ? 0xb4502a : 0xe89a4a, 0xffd36a, 0x7a2e1a, a);
      else {
        const [base, light, dark] = TouchControls.COLORS[k];
        pxButton(g, b.x, b.y, b.r, base, light, dark, a);
      }
      this.ic[k].setAlpha(b.on ? 1 : 0.75).setY(b.y + (held ? 2 : 0) - (k === 'e' ? 0 : 3));
      this.cap[k].style.opacity = b.on ? '1' : '0.75';
    }
    if (this.active) {
      g.fillStyle(0x27335d, 0.32).fillCircle(this.ox, this.oy, 56 / pixelScale);
      g.lineStyle(2 / pixelScale, 0xf4f8fb, 0.82).strokeCircle(this.ox, this.oy, 56 / pixelScale);
      const thumbX = this.ox + this.joy.x * 40 / pixelScale, thumbY = this.oy + this.joy.y * 40 / pixelScale;
      g.fillStyle(0x526b89, 0.88).fillCircle(thumbX, thumbY, 18 / pixelScale);
      g.lineStyle(1 / pixelScale, 0xf4f8fb, 0.9).strokeCircle(thumbX, thumbY, 18 / pixelScale);
    } else { // gợi ý vị trí joystick
      const w = this.s.scale.width, h = this.s.scale.height;
      g.lineStyle(2 / pixelScale, 0x526b89, 0.38).strokeCircle(w * 0.18, h * 0.72, 52 / pixelScale);
    }
  }
}
