import Phaser from 'phaser';
import type { Room } from 'colyseus.js';
import { C, EMOTES, phaseAt } from '@fe/shared';
import { iconURL, skinKey, spriteCanvas, SPRITES } from './sprites';
import { audio } from './audio';
import * as net from './net';
import { TouchControls } from './touch';
import { pxBox } from './px';
import { FONT } from './theme';

const GLOW_SIZE = 512, GLOW_RADIUS = GLOW_SIZE / 2;
const NODE_SHADOWS: Record<string, [number, number, number]> = {
  tree: [2.4, 1.25, 18],
  bush: [1.8, 1.25, 7],
  rock: [1.8, 1.25, 8],
  drift: [1.5, 1, 4],
  hearth: [2.8, 1.4, 10],
  pot: [1.8, 1.25, 11],
};

export class GameScene extends Phaser.Scene {
  room!: Room; S: any; pixelScale = 1;
  me: any;
  p!: Phaser.GameObjects.Sprite; // người chơi local (dự đoán phía client)
  pShadow!: Phaser.GameObjects.Image; pCastShadow!: Phaser.GameObjects.Sprite; winds: Phaser.GameObjects.Image[] = []; reducedMotion = false;
  others = new Map<string, { s: Phaser.GameObjects.Sprite; label: HTMLElement; shadow: Phaser.GameObjects.Image; castShadow: Phaser.GameObjects.Sprite }>();
  nodeSpr = new Map<string, Phaser.GameObjects.Sprite>();
  nodeShadows = new Map<string, Phaser.GameObjects.Image>();
  keys!: Record<string, Phaser.Input.Keyboard.Key>;
  rt!: Phaser.GameObjects.RenderTexture; glow!: Phaser.GameObjects.Image;
  bars!: Phaser.GameObjects.Graphics;
  tc!: TouchControls; isTouch = false; moving = false;
  arrow!: Phaser.GameObjects.Graphics; wi: Phaser.GameObjects.Image[] = [];
  sendAcc = 0; lastHold: string | null = null;
  flame!: Phaser.GameObjects.Sprite; warm!: Phaser.GameObjects.Image;
  snow!: Phaser.GameObjects.Particles.ParticleEmitter; embers!: Phaser.GameObjects.Particles.ParticleEmitter;
  lastFire = 70; lastPhase = -1; sfxAcc = 0; chopAcc = 0; prevFrozen = false; prevPotReady = false; lastKind = '';
  enemies = new Map<string, Phaser.GameObjects.Sprite>(); pings = new Map<string, Phaser.GameObjects.Image>();
  hpg!: Phaser.GameObjects.Graphics; wg!: Phaser.GameObjects.Graphics; wl: Phaser.GameObjects.Text[] = [];
  textLayer!: HTMLElement; domTimer!: HTMLElement; domTimerValue!: HTMLElement; domHud!: HTMLElement; domExtra!: HTMLElement; domRoom!: HTMLElement; domHint!: HTMLElement; domHintText!: HTMLElement; domMessage!: HTMLElement; domMyLabel!: HTMLElement;
  hudCells = new Map<string, HTMLElement[]>(); hudValues = new Map<string, HTMLElement>(); domSlots: HTMLImageElement[] = [];
  domPot!: HTMLElement; domTorch!: HTMLElement; domWarmth!: HTMLElement; domAcc = 0; domDue = false;
  wheel = { open: false, cx: 0, cy: 0, touch: false, pointerId: -1, anchorX: 0, anchorY: 0, dragging: false }; boundRoom: Room | null = null; actx: AudioContext | null = null;

  create() {
    this.room = this.registry.get('room'); this.S = this.room.state;
    this.textLayer = document.getElementById('game-text')!;
    this.textLayer.replaceChildren();
    const domText = (className: string, tag = 'span') => {
      const element = document.createElement(tag);
      element.className = `game-text ${className}`;
      this.textLayer.appendChild(element);
      return element;
    };
    this.domTimer = domText('game-timer-text', 'div');
    const timerIcon = document.createElement('img');
    timerIcon.className = 'game-pixel-icon';
    timerIcon.alt = '';
    timerIcon.src = iconURL('clock');
    this.domTimerValue = document.createElement('span');
    this.domTimer.append(timerIcon, this.domTimerValue);
    this.domRoom = domText('game-room-text');
    this.domTimer.appendChild(this.domRoom);
    this.domHud = domText('game-hud-panel', 'section');
    const metricRows: [string, string, string, string][] = [
      ['fire', 'Lửa', 'flame', 'fire'],
      ['temp', 'Lạnh', 'snow', 'cold'],
      ['stam', 'Sức', 'bolt', 'stamina'],
    ];
    for (const [key, label, icon, tone] of metricRows) {
      const row = document.createElement('div');
      row.className = `game-hud-row ${tone}`;
      const image = document.createElement('img');
      image.className = 'game-pixel-icon';
      image.alt = '';
      image.src = iconURL(icon);
      const name = document.createElement('span');
      name.className = 'game-hud-name';
      name.textContent = label;
      const meter = document.createElement('span');
      meter.className = 'game-hud-meter';
      meter.setAttribute('role', 'meter');
      meter.setAttribute('aria-label', label);
      meter.setAttribute('aria-valuemin', '0');
      meter.setAttribute('aria-valuemax', '100');
      const cells = Array.from({ length: 10 }, () => {
        const cell = document.createElement('span');
        cell.className = 'game-hud-cell';
        meter.appendChild(cell);
        return cell;
      });
      const value = document.createElement('span');
      value.className = 'game-hud-value';
      row.append(image, name, meter, value);
      this.domHud.appendChild(row);
      this.hudCells.set(key, cells);
      this.hudValues.set(key, value);
    }
    const inventory = document.createElement('div');
    inventory.className = 'game-hud-inventory';
    this.domSlots = [0, 1].map(() => {
      const slot = document.createElement('span');
      slot.className = 'game-hud-slot';
      const image = document.createElement('img');
      image.className = 'game-pixel-icon';
      image.alt = '';
      image.hidden = true;
      slot.appendChild(image);
      inventory.appendChild(slot);
      return image;
    });
    const statuses = document.createElement('div');
    statuses.className = 'game-hud-status';
    const status = (icon: string, label: string) => {
      const item = document.createElement('span');
      item.className = 'game-hud-chip';
      const image = document.createElement('img');
      image.className = 'game-pixel-icon';
      image.alt = '';
      image.src = iconURL(icon);
      const text = document.createElement('span');
      text.textContent = label;
      item.append(image, text);
      statuses.appendChild(item);
      return text;
    };
    this.domExtra = domText('game-hud-extra', 'section');
    this.domPot = status('bowl', 'Nồi 0/2');
    this.domTorch = status('torch', '');
    this.domWarmth = status('flame', '');
    this.domExtra.append(inventory, statuses);
    this.domHint = domText('game-hint-text', 'div');
    const hintImage = document.createElement('img');
    hintImage.className = 'game-pixel-icon';
    hintImage.alt = '';
    this.domHintText = document.createElement('span');
    this.domHint.append(hintImage, this.domHintText);
    this.domExtra.appendChild(this.domHint);
    this.domMessage = domText('game-message-text');
    this.domMyLabel = domText('game-player-label');
    const W = C.WORLD, H = C.HEARTH;
    for (const key of Object.keys(SPRITES)) {
      if (this.textures.exists(key)) continue;
      this.textures.addCanvas(key, spriteCanvas(key))!.setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    if (!this.textures.exists('ground')) {
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
      const context = canvas.getContext('2d')!;
      context.fillStyle = '#8192a5'; context.fillRect(0, 0, 64, 64);
      let seed = 11;
      const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 12; i++) {
        context.fillStyle = random() < 0.5 ? '#9aabba' : '#708399';
        context.fillRect(Math.floor(random() * 56), Math.floor(random() * 56), 4 + Math.floor(random() * 5), 4 + Math.floor(random() * 5));
      }
      for (let i = 0; i < 36; i++) {
        context.fillStyle = random() < 0.5 ? '#b0bdc8' : '#687b90';
        context.fillRect(Math.floor(random() * 62), Math.floor(random() * 62), 2, 2);
      }
      this.textures.addCanvas('ground', canvas);
    }
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0xffffff).fillRect(1, 1, 2, 2); g.generateTexture('flake', 4, 4); g.clear();
    g.fillStyle(0xffb347).fillRect(1, 1, 1, 1); g.generateTexture('spark', 3, 3); g.clear();
    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = glowCanvas.height = GLOW_SIZE;
    const glowContext = glowCanvas.getContext('2d')!;
    const glowPixels = glowContext.createImageData(GLOW_SIZE, GLOW_SIZE);
    for (let y = 0; y < GLOW_SIZE; y++) {
      for (let x = 0; x < GLOW_SIZE; x++) {
        const distance = Math.hypot(x - GLOW_RADIUS, y - GLOW_RADIUS) / GLOW_RADIUS;
        const falloff = Math.max(0, Math.min(1, 1 - distance));
        const alpha = Math.round(falloff * falloff * (3 - 2 * falloff) * 255);
        if (alpha > 0) {
          const index = (y * GLOW_SIZE + x) * 4;
          glowPixels.data[index] = glowPixels.data[index + 1] = glowPixels.data[index + 2] = 255;
          glowPixels.data[index + 3] = alpha;
        }
      }
    }
    glowContext.putImageData(glowPixels, 0, 0);
    this.textures.addCanvas('glow', glowCanvas)!.setFilter(Phaser.Textures.FilterMode.LINEAR);
    g.destroy();

    this.add.tileSprite(W / 2, W / 2, W, W, 'ground');

    this.me = this.S.players.get(this.room.sessionId);
    this.pixelScale = this.registry.get('pixelScale') || 1;
    this.layoutHudPixels(this.pixelScale);
    this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.pShadow = this.add.image(this.me?.x ?? H.x, (this.me?.y ?? H.y) + 12, 'shadow').setDepth(9).setAlpha(0.75);
    this.pCastShadow = this.add.sprite(this.me?.x ?? H.x, this.me?.y ?? H.y, skinKey(this.me?.skin)).setOrigin(0.5, 0.8).setTintFill(0x151322).setDepth(9).setAlpha(0);
    this.p = this.add.sprite(this.me?.x ?? H.x, this.me?.y ?? H.y, skinKey(this.me?.skin)).setDepth(10);
    this.cameras.main.setBounds(0, 0, W, W).startFollow(this.p, true, 0.1, 0.1);

    this.glow = this.add.image(0, 0, 'glow').setVisible(false);
    this.rt = this.add.renderTexture(0, 0, this.scale.width, this.scale.height).setOrigin(0).setScrollFactor(0).setDepth(100);
    this.scale.on('resize', (s: Phaser.Structs.Size) => this.rt.resize(s.width, s.height));
    this.bars = this.add.graphics().setScrollFactor(0).setDepth(200);
    this.warm = this.add.image(H.x, H.y, 'glow').setTint(0xffb74d).setBlendMode(Phaser.BlendModes.NORMAL).setDepth(6);
    this.flame = this.add.sprite(H.x, H.y - 8, 'flame_0').setDepth(7);
    this.embers = this.add.particles(H.x, H.y - 10, 'spark', { x: { min: -14, max: 14 }, lifespan: 1300, speedY: { min: -75, max: -35 }, speedX: { min: -15, max: 15 }, scale: { start: 1, end: 0 }, alpha: { start: 1, end: 0 }, blendMode: 'ADD', frequency: 120 }).setDepth(8);
    this.snow = this.add.particles(0, 0, 'flake', { x: { min: 0, max: this.scale.width + 400 }, y: -10, lifespan: 7500, speedY: { min: 50, max: 110 }, speedX: { min: -30, max: 0 }, scale: { min: 0.5, max: 1.3 }, alpha: { start: 0.9, end: 0.5 }, frequency: 80 }).setScrollFactor(0).setDepth(104);
    this.winds = [0, 1, 2].map(() => this.add.image(0, 0, 'wind').setScrollFactor(0).setDepth(105).setAlpha(0.65).setVisible(false));
    this.hpg = this.add.graphics().setDepth(102);
    this.wg = this.add.graphics().setScrollFactor(0).setDepth(210);
    ['Cần Củi', 'Nấu Súp', 'Thủ Nhà', 'Cứu Tôi'].forEach((t, i) => {
      this.wl.push(this.add.text(0, 0, t, { fontFamily: FONT, fontSize: '14px', color: '#f5d6a9', stroke: '#151322', strokeThickness: 3 }).setOrigin(0.5).setScrollFactor(0).setDepth(211).setResolution(Math.min(2, window.devicePixelRatio || 1)).setVisible(false));
      this.wi.push(this.add.image(0, 0, 'ic_' + ['wood', 'bowl', 'shield', 'cross'][i]).setScale(2).setScrollFactor(0).setDepth(211).setVisible(false));
    });
    this.bind(this.room);
    this.arrow = this.add.graphics().setDepth(103);
    this.isTouch = !!this.sys.game.device.input.touch || matchMedia('(pointer: coarse)').matches || /[?&]touch=1/.test(location.search);

    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SHIFT,E,F,SPACE,Q,M,ONE,TWO,THREE,FOUR') as any;
    this.input.addPointer(2);
    this.tc = new TouchControls(this, (act) => this.onAct(act), this.isTouch);
    this.input.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
      if (this.wheel.open && this.wheel.touch) {
        const type = this.sector(ptr);
        if (type) { this.sendPing(type); this.wheel.open = false; }
        return;
      }
      if (!ptr.wasTouch) {
        if (ptr.middleButtonDown()) { this.openWheel(ptr, false); return; }
        if (ptr.leftButtonDown() && !this.isTouch) { net.send(this.room, 'throw', { dx: ptr.worldX - this.p.x, dy: ptr.worldY - this.p.y }); return; }
      }
      this.tc.down(ptr);
    });
    this.input.on('pointermove', (ptr: Phaser.Input.Pointer) => {
      this.tc.move(ptr);
      if (this.wheel.open && this.wheel.touch && ptr.id === this.wheel.pointerId
        && Math.hypot(ptr.x - this.wheel.anchorX, ptr.y - this.wheel.anchorY) >= 12) this.wheel.dragging = true;
    });
    this.input.on('gameout', () => this.tc.reset());
    this.scale.on('resize', () => this.tc.layout());
    this.input.keyboard!.on('keydown-Q', () => { if (!this.wheel.open) this.openWheel(this.input.activePointer, false); });
    this.input.keyboard!.on('keyup-Q', () => { if (this.wheel.open && !this.wheel.touch) { this.sendPing(this.sector(this.input.activePointer)); this.wheel.open = false; } });
    this.input.on('pointerup', (ptr: Phaser.Input.Pointer) => {
      if (this.wheel.open && this.wheel.touch && ptr.id === this.wheel.pointerId) {
        if (this.wheel.dragging) {
          this.sendPing(this.sector(ptr));
          this.wheel.open = false;
        } else this.wheel.pointerId = -1;
      }
      if (this.wheel.open && !this.wheel.touch && !ptr.wasTouch && ptr.button === 1) { this.sendPing(this.sector(ptr)); this.wheel.open = false; }
      this.tc.up(ptr);
    });
  }

  bind(room: Room) {
    if (this.boundRoom === room) return; this.boundRoom = room;
    room.onMessage('left', (m: { name: string }) => {
      const toast = document.createElement('span');
      toast.className = 'game-text game-toast-text';
      toast.textContent = `${m.name} đã rời trận`;
      this.textLayer.appendChild(toast);
      window.setTimeout(() => toast.classList.add('fade'), 2500);
      window.setTimeout(() => toast.remove(), 3100);
    });
    room.onMessage('emote', (m: { sid: string; i: number }) => {
      const sp = m.sid === room.sessionId ? this.p : this.others.get(m.sid)?.s; if (!sp) return;
      const t = this.add.image(sp.x, sp.y - 40, 'ic_' + EMOTES[m.i]).setScale(3).setDepth(103);
      this.tweens.add({ targets: t, y: t.y - 36, alpha: 0, duration: 1600, onComplete: () => t.destroy() });
    });
    room.onMessage('fx', (m: any) => {
      if (m.t === 'swing') audio.swing(); else audio.hit();
      if (m.t === 'swing') { const c = this.add.circle(m.x, m.y, 20).setStrokeStyle(3, 0xffd24a).setDepth(102); this.tweens.add({ targets: c, scale: 2.4, alpha: 0, duration: 250, onComplete: () => c.destroy() }); }
      else if (m.t === 'throw') { const l = this.add.line(0, 0, m.x, m.y, m.tx, m.ty, 0xfff1a8).setOrigin(0).setLineWidth(3).setDepth(102); this.tweens.add({ targets: l, alpha: 0, duration: 200, onComplete: () => l.destroy() }); }
    });
  }
  openWheel(ptr: Phaser.Input.Pointer, touch: boolean) {
    this.wheel = {
      open: true, touch, cx: touch ? this.scale.width / 2 : ptr.x, cy: touch ? this.scale.height / 2 : ptr.y,
      pointerId: touch ? ptr.id : -1, anchorX: ptr.x, anchorY: ptr.y, dragging: false,
    };
  }
  sector(ptr: Phaser.Input.Pointer): string | null {
    const dx = ptr.x - this.wheel.cx, dy = ptr.y - this.wheel.cy; if (Math.hypot(dx, dy) < 12) return null;
    return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'soup' : 'help') : (dy < 0 ? 'wood' : 'defend');
  }
  sendPing(type: string | null) { if (type) net.send(this.room, 'ping', { type }); }
  placeWorldLabel(element: HTMLElement, x: number, y: number, text: string) {
    const camera = this.cameras.main, s = this.pixelScale;
    if (element.textContent !== text) element.textContent = text;
    element.style.left = `${Math.round((x - camera.scrollX) * camera.zoom) * s}px`;
    element.style.top = `${Math.round((y - camera.scrollY) * camera.zoom) * s}px`;
  }
  updateCastShadow(shadow: Phaser.GameObjects.Sprite, x: number, y: number) {
    const dx = x - C.HEARTH.x, dy = y - C.HEARTH.y, distance = Math.hypot(dx, dy);
    const radius = this.radius(), light = this.S.fire > 0 ? Phaser.Math.Clamp(1 - distance / radius, 0, 1) : 0;
    if (light <= 0) { shadow.setAlpha(0); return; }
    const ux = distance > 1 ? dx / distance : 0, uy = distance > 1 ? dy / distance : 1;
    const length = 8 + Math.min(distance, radius) * 0.08;
    shadow.setPosition(x + ux * length, y + 12 + uy * length)
      .setRotation(Math.atan2(uy, ux))
      .setScale(1, 0.18 + light * 0.06)
      .setAlpha(0.2 + light * 0.45);
  }
  beep() {
    try { this.actx = this.actx || new AudioContext(); const o = this.actx.createOscillator(), g = this.actx.createGain(); o.frequency.value = 660; o.connect(g); g.connect(this.actx.destination); g.gain.setValueAtTime(0.08, this.actx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, this.actx.currentTime + 0.18); o.start(); o.stop(this.actx.currentTime + 0.18); } catch { /* chưa có audio */ }
  }

  effects(dt: number, want: string | null) {
    const S = this.S, me = this.me, idx = [0, 1, 2, 3].find(i => phaseAt(S.t) === phaseAt([0, 120, 270, 390][i]))!;
    if (idx !== this.lastPhase) { this.lastPhase = idx; audio.setPhase(idx); this.snow.frequency = [80, 55, 30, 16][idx] * (this.isTouch ? 2 : 1); this.snow.gravityX = [-5, -20, -70, -140][idx]; }
    const fr = Phaser.Math.Clamp(S.fire / 100, 0, 1), tt = this.time.now / 1000;
    this.flame.setTexture(`flame_${Math.floor(tt * 6) % 3}`).setScale((0.7 + fr * 0.65) * (1 + 0.06 * Math.sin(tt * 12))).setAlpha(S.fire > 0 ? 1 : 0.2);
    this.warm.setScale(this.radius() * 2 / GLOW_SIZE * 0.9).setAlpha((0.24 + 0.08 * Math.sin(tt * 9)) * (S.fire > 0 ? 1 : 0.2));
    this.embers.frequency = Phaser.Math.Clamp(300 - S.fire * 2.8, 60, 400);
    if (this.lastFire - S.fire >= 8) { if (!this.reducedMotion) this.cameras.main.shake(140, 0.005); audio.hit(); } // quái chạm lửa
    this.lastFire = S.fire;
    this.sfxAcc += dt; if (this.sfxAcc > 0.12) { this.sfxAcc = 0; if (Math.random() < 0.25 + fr * 0.5) audio.crackle(fr); }
    // chặt cây / đào đá: tiếng theo nhịp
    const tgt = want ? S.nodes.find((n: any) => n.id === want) : null; this.lastKind = tgt?.kind ?? '';
    this.chopAcc += dt; if (me.chan > 0 && (this.lastKind === 'tree' || this.lastKind === 'rock') && this.chopAcc > 0.6) { this.chopAcc = 0; audio.chop(); }
    if (S.potReady && !this.prevPotReady) audio.chime(); this.prevPotReady = S.potReady;
    if (this.prevFrozen && !me.frozen) audio.chime(); this.prevFrozen = me.frozen;
    const k = this.keys;
    if (Phaser.Input.Keyboard.JustDown(k.M)) audio.toggleMute();
    [k.ONE, k.TWO, k.THREE, k.FOUR].forEach((key, i) => { if (Phaser.Input.Keyboard.JustDown(key)) net.send(this.room, 'emote', { i }); });
    const storm = idx >= 2 && !this.reducedMotion, now = this.time.now, width = this.scale.width, height = this.scale.height;
    this.winds.forEach((vortex, i) => {
      vortex.setVisible(storm);
      if (storm) {
        const y = ((now / (45 + i * 8) + i * height / 3) % height);
        vortex.setPosition(i === 1 ? width - 12 : 12, y).setFlipX(i === 1);
      }
    });
  }

  onAct(a: string) {
    if (a === 'eat') net.send(this.room, 'eat'); else if (a === 'torch') net.send(this.room, 'swing');
    else if (a === 'throw') net.send(this.room, 'throw', {}); else this.openWheel(this.input.activePointer, true);
  }
  useful(id: string): boolean {
    if (id.startsWith('p:')) return true;
    const S = this.S, n = S.nodes.find((x: any) => x.id === id); if (!n) return false;
    const inv = [0, 1].map(i => this.me.inv[i] || ''), free = inv.includes(''), has = (...a: string[]) => inv.some(v => a.includes(v));
    switch (n.kind) {
      case 'tree': case 'bush': case 'rock': case 'drift': return free;
      case 'hearth': return has('wood', 'resin', 'coal');
      case 'pot': return S.potReady ? free : S.potCook <= 0 && S.potIng < 2 && has('berry');
    } return false;
  }
  promptFor(id: string): string {
    if (id.startsWith('p:')) return 'Rã đông';
    const n = this.S.nodes.find((x: any) => x.id === id); if (!n) return '';
    return ({ tree: 'Chặt cây', bush: 'Hái quả', rock: 'Đào đá lửa', drift: 'Nhặt gỗ', hearth: 'Bỏ vào lửa', pot: this.S.potReady ? 'Lấy súp' : 'Bỏ quả vào nồi' } as Record<string, string>)[n.kind] ?? '';
  }
  hint(): [string, string] | null {
    const S = this.S, me = this.me; if (S.status !== 'playing') return null;
    const inv = [0, 1].map(i => me.inv[i] || '');
    if (me.frozen) return ['snow', 'Bạn bị đóng băng.\nChờ đồng đội rã đông.'];
    const outside = Math.hypot(this.p.x - C.HEARTH.x, this.p.y - C.HEARTH.y) > this.radius();
    let near = false; S.enemies.forEach((e: any) => { if (Math.hypot(e.x - C.HEARTH.x, e.y - C.HEARTH.y) < 320) near = true; });
    if (near) return ['ghost', me.torch > 0 ? 'Quái đang tới!\nĐứng gần và bấm Đuốc.' : 'Ra lửa, bấm Đuốc\nđể lấy đuốc.'];
    if (me.temp < 45 && outside) return ['snow', 'Bạn đang lạnh.\nTheo mũi tên về vùng sáng.'];
    if ((inv.includes('wood') || inv.includes('resin')) && S.fire < 95) return ['wood', 'Mang củi về lửa.\nĐứng cạnh để thêm vào.'];
    if (S.potReady) return ['bowl', 'Súp đã chín!\nRa nồi để lấy.'];
    if (inv.includes('soup')) return ['bowl', 'Bấm nút Ăn để hồi sức\nvà giữ ấm.'];
    if (S.fire < 55) return ['tree', 'Lửa yếu! Chặt cây thông\nđể lấy thêm gỗ.'];
    if (S.t < 40) return ['flame', 'Giữ lửa cháy 8 phút.\nChặt cây, mang củi về.'];
    return null;
  }

  radius() { return Phaser.Math.Linear(C.FIRE.rMin, C.FIRE.rMax, this.S.fire / C.FIRE.max); }

  setPixelScale(scale: number) {
    this.pixelScale = scale;
    this.layoutHudPixels(scale);
    this.tc?.layout();
  }

  layoutHudPixels(scale: number) {
    this.textLayer.querySelectorAll<HTMLImageElement>('.game-pixel-icon').forEach(image => {
      image.style.width = `${7 * scale}px`;
      image.style.height = `${7 * scale}px`;
    });
    this.domHud.style.borderWidth = '0';
    this.domHud.style.padding = `${2 * scale}px`;
    this.domHud.style.gap = `${scale}px`;
    this.domSlots.forEach(image => {
      image.parentElement!.style.width = `${10 * scale}px`;
      image.parentElement!.style.height = `${10 * scale}px`;
      image.parentElement!.style.borderWidth = `${scale}px`;
    });
    this.hudCells.forEach(cells => cells.forEach(cell => {
      cell.style.width = `${2 * scale}px`;
      cell.style.height = `${3 * scale}px`;
    }));
    this.domHud.querySelectorAll<HTMLElement>('.game-hud-meter').forEach(meter => {
      meter.style.gap = `${scale}px`;
      meter.style.padding = `${scale}px`;
      meter.style.borderWidth = `${scale}px`;
    });
  }

  update(_: number, ms: number) {
    const dt = ms / 1000, S = this.S, k = this.keys;
    this.domAcc += dt;
    this.domDue = this.domAcc >= 1 / 30;
    if (this.domDue) this.domAcc %= 1 / 30;
    if (this.room !== this.registry.get('room')) { this.room = this.registry.get('room'); this.S = this.room.state; this.bind(this.room); }
    this.me = S.players.get(this.room.sessionId);
    const me = this.me; if (!me) return;
    const playing = S.status === 'playing';

    // --- Di chuyển local (dự đoán) + gửi 20Hz ---
    let sprint = false; this.moving = false;
    if (playing && !me.frozen) {
      const x = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0) + this.tc.joy.x;
      const y = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0) + this.tc.joy.y;
      const v = new Phaser.Math.Vector2(x, y); if (v.length() > 1) v.normalize(); this.moving = v.length() > 0.1;
      sprint = k.SHIFT.isDown && v.length() > 0.1 && me.stam > 0;
      const heavy = me.inv.every((i: string) => i === 'wood' || i === 'resin');
      const sp = C.SPEED * (sprint ? C.STAMINA.sprintMul : 1) * (heavy ? C.HEAVY_MUL : 1);
      this.p.x = Phaser.Math.Clamp(this.p.x + v.x * sp * dt, 0, C.WORLD); this.p.y = Phaser.Math.Clamp(this.p.y + v.y * sp * dt, 0, C.WORLD);
    }
    // Reconciliation: server là chuẩn; lệch xa thì kéo về
    const err = Math.hypot(this.p.x - me.x, this.p.y - me.y);
    if (err > 90 || me.frozen) { this.p.x = me.x; this.p.y = me.y; }
    else if (err > 4 && !playing) { this.p.x = me.x; this.p.y = me.y; }
    this.sendAcc += dt;
    if (playing && this.sendAcc >= 0.05) { this.sendAcc = 0; net.send(this.room, 'move', { x: this.p.x, y: this.p.y, sprint }); }
    this.p.setTexture(skinKey(me.skin)); if (me.frozen) this.p.setTint(0x9fe3ff); else this.p.clearTint();
    this.pShadow.setPosition(this.p.x, this.p.y + 12);
    this.pCastShadow.setTexture(skinKey(me.skin));
    this.updateCastShadow(this.pCastShadow, this.p.x, this.p.y);
    if (this.domDue) this.placeWorldLabel(this.domMyLabel, this.p.x, this.p.y - 16, me.name);

    // --- Người chơi khác: nội suy (Lerp) ---
    const seen = new Set<string>(); const a = Math.min(1, dt * 12);
    S.players.forEach((pl: any, id: string) => {
      if (id === this.room.sessionId) return; seen.add(id);
      let o = this.others.get(id);
      if (!o) {
        const label = document.createElement('span');
        label.className = 'game-text game-player-label';
        this.textLayer.appendChild(label);
        o = {
          s: this.add.sprite(pl.x, pl.y, skinKey(pl.skin)).setDepth(10),
          label,
          shadow: this.add.image(pl.x, pl.y + 12, 'shadow').setDepth(9).setAlpha(0.75),
          castShadow: this.add.sprite(pl.x, pl.y, skinKey(pl.skin)).setOrigin(0.5, 0.8).setTintFill(0x151322).setDepth(9).setAlpha(0),
        };
        this.others.set(id, o);
      }
      o.s.x = Phaser.Math.Linear(o.s.x, pl.x, a); o.s.y = Phaser.Math.Linear(o.s.y, pl.y, a);
      o.shadow.setPosition(o.s.x, o.s.y + 12);
      o.castShadow.setTexture(skinKey(pl.skin));
      this.updateCastShadow(o.castShadow, o.s.x, o.s.y);
      o.s.setTexture(skinKey(pl.skin)).setAlpha(pl.dead ? 0.45 : pl.connected ? 1 : 0.7); if (pl.dead) o.s.setTint(0x555555); else if (pl.frozen) o.s.setTint(0x9fe3ff); else o.s.clearTint();
      if (this.domDue) this.placeWorldLabel(o.label, o.s.x, o.s.y - 16, pl.dead ? `${pl.name} (đã rời)` : pl.name + (pl.isBot || !pl.connected ? ' [BOT]' : ''));
    });
    for (const [id, o] of this.others) if (!seen.has(id)) { o.s.destroy(); o.shadow.destroy(); o.castShadow.destroy(); o.label.remove(); this.others.delete(id); }

    // --- Node tài nguyên ---
    const live = new Set<string>();
    S.nodes.forEach((n: any) => {
      live.add(n.id); let sp = this.nodeSpr.get(n.id);
      if (!sp) {
        const [scaleX, scaleY, y] = NODE_SHADOWS[n.kind] ?? [1.8, 1.25, 8];
        const shadow = this.add.image(n.x, n.y + y, 'shadow').setDepth(3).setScale(scaleX, scaleY).setAlpha(0.55);
        sp = this.add.sprite(n.x, n.y, n.kind).setDepth(n.kind === 'hearth' || n.kind === 'pot' ? 5 : 4);
        this.nodeShadows.set(n.id, shadow);
        this.nodeSpr.set(n.id, sp);
      }
      sp.setVisible(n.alive);
      this.nodeShadows.get(n.id)?.setVisible(n.alive);
    });
    for (const [id, sp] of this.nodeSpr) if (!live.has(id)) {
      sp.destroy();
      this.nodeShadows.get(id)?.destroy();
      this.nodeShadows.delete(id);
      this.nodeSpr.delete(id);
    }

    // --- Quái bóng đêm ---
    const eseen = new Set<string>(); this.hpg.clear();
    S.enemies.forEach((e: any, id: string) => {
      eseen.add(id); let sp = this.enemies.get(id);
      if (!sp) { sp = this.add.sprite(e.x, e.y, e.kind).setDepth(101).setAlpha(0.9); this.enemies.set(id, sp); }
      sp.x = Phaser.Math.Linear(sp.x, e.x, a); sp.y = Phaser.Math.Linear(sp.y, e.y, a);
      const w = e.kind === 'brute' ? 44 : 26; this.hpg.fillStyle(0x000000, 0.6).fillRect(sp.x - w / 2, sp.y - (e.kind === 'brute' ? 38 : 24), w, 4).fillStyle(0xff5566).fillRect(sp.x - w / 2, sp.y - (e.kind === 'brute' ? 38 : 24), w * e.hp / e.maxHp, 4);
    });
    for (const [id, sp] of this.enemies) if (!eseen.has(id)) { sp.destroy(); this.enemies.delete(id); }

    // --- Ping icons ---
    const ICON: Record<string, string> = { wood: 'wood', soup: 'bowl', defend: 'shield', help: 'cross' }; const pseen = new Set<string>();
    S.pings.forEach((pg: any) => {
      pseen.add(pg.id); let t = this.pings.get(pg.id);
      if (!t) { t = this.add.image(pg.x, pg.y - 40, 'ic_' + (ICON[pg.type] || 'bubble')).setScale(3).setDepth(103); (t as any).born = this.time.now; this.pings.set(pg.id, t); audio.ping(); }
      const age = (this.time.now - (t as any).born) / 1000; t.y = pg.y - 40 - Math.sin(age * 6) * 4; t.setAlpha(Math.min(1, (6 - age) / 1.5));
    });
    for (const [id, t] of this.pings) if (!pseen.has(id)) { t.destroy(); this.pings.delete(id); }
    if (Phaser.Input.Keyboard.JustDown(k.SPACE)) net.send(this.room, 'swing');

    // --- Chọn mục tiêu tương tác & gửi 'hold' khi đổi ---
    let best: string | null = null, bd = 60, bx = 0, by = 0;
    S.nodes.forEach((n: any) => { if (!n.alive) return; const d = Math.hypot(this.p.x - n.x, this.p.y - n.y); if (d < bd) { bd = d; best = n.id; } });
    S.players.forEach((pl: any, id: string) => { if (id === this.room.sessionId || !pl.frozen || pl.dead) return; const d = Math.hypot(this.p.x - pl.x, this.p.y - pl.y); if (d < bd) { bd = d; best = 'p:' + id; } });
    const useful = best ? this.useful(best) : false;
    const inv = [0, 1].map(i => me.inv[i] || '');
    this.tc.setState({ eat: inv.includes('soup'), throw: inv.includes('flint') }, best && useful ? this.promptFor(best) : '', me.torch > 0 ? 'Vụt' : 'Đuốc');
    const auto = this.tc.enabled && !this.moving && useful; // cảm ứng: đứng yên gần vật thể -> tự tương tác
    const hold = playing && !me.frozen && (k.E.isDown || this.tc.eHeld || auto);
    const want = hold ? best : null;
    if (want !== this.lastHold) { this.lastHold = want; net.send(this.room, 'hold', { id: want }); }
    if (Phaser.Input.Keyboard.JustDown(k.F)) net.send(this.room, 'eat');
    this.effects(dt, want);
    this.draw(want !== null);
  }

  draw(channeling: boolean) {
    const S = this.S, me = this.me, w = this.scale.width, h = this.scale.height, cam = this.cameras.main;
    const ph = phaseAt(S.t);
    const night = Phaser.Math.Clamp(S.t / 150, 0, 1);
    const storm = Phaser.Math.Clamp((S.t - 270) / 120, 0, 1);
    this.rt.clear(); this.rt.fill(0x10172f, 0.08 + night * 0.62 + storm * 0.08);
    this.glow.setScale(this.radius() * 2 / GLOW_SIZE);
    this.rt.erase(this.glow, C.HEARTH.x - cam.scrollX, C.HEARTH.y - cam.scrollY);
    const b = this.bars; b.clear();
    const uiScale = 1 / this.pixelScale;
    if (channeling && me.chan > 0) { const px = (this.p.x - cam.scrollX) * uiScale, py = (this.p.y - cam.scrollY + 30) * uiScale; b.fillStyle(0x000000, 0.65).fillRect(px - 30 * uiScale, py, 60 * uiScale, 8 * uiScale); b.fillStyle(0xffffff).fillRect(px - 30 * uiScale, py, 60 * uiScale * me.chan, 8 * uiScale); }
    const wg = this.wg; wg.clear();
    this.wl.forEach(t => t.setVisible(this.wheel.open)); this.wi.forEach(t => t.setVisible(this.wheel.open));
    if (this.wheel.open) {
      const { cx, cy } = this.wheel, ptr = this.input.activePointer, sec = this.wheel.touch && !this.wheel.dragging ? null : this.sector(ptr);
      pxBox(wg, cx - 58, cy - 46, 116, 92, 0x3a2118, 0.98, 8);
      pxBox(wg, cx - 54, cy - 42, 108, 84, 0x693a2d, 0.98, 6);
      [['wood', 0, -24], ['soup', 30, 0], ['defend', 0, 24], ['help', -30, 0]].forEach(([id, ox, oy], i) => {
        const x = cx + (ox as number), y = cy + (oy as number);
        pxBox(wg, x - 26, y - 19, 52, 38, sec === id ? 0xe89a4a : 0x3a2118, 0.98, 5);
        this.wl[i].setPosition(x, y + 12).setScale(uiScale);
        this.wi[i].setPosition(x, y - 6).setScale(2);
      });
    }
    this.tc.draw();
    const mm = Math.floor(S.t / 60), ss = Math.floor(S.t % 60).toString().padStart(2, '0');
    const potTxt = S.potReady ? 'XONG' : S.potCook > 0 ? `${S.potCook.toFixed(0)}s` : `${S.potIng}/2`;
    const itemIcon: Record<string, string> = { wood: 'wood', resin: 'resin', berry: 'berry', soup: 'bowl', flint: 'flint', coal: 'coal' };
    const timerText = `${mm}:${ss}/8:00 ${ph.name}`;
    const over = S.status === 'over';
    const hint = over ? null : this.hint();
    const message = over ? 'Ván đấu kết thúc' : this.isTouch ? '' : 'WASD đi - Shift chạy - giữ E tương tác - F ăn - Space đuốc - Click ném đá - giữ Q ping - 1-4 emote - Esc thoát';
    if (this.domDue) {
      const setMeter = (key: string, value: number) => {
        const amount = Phaser.Math.Clamp(Math.round(value), 0, 100), cells = this.hudCells.get(key)!;
        const meter = cells[0].parentElement!;
        if (meter.dataset.value === String(amount)) return;
        meter.dataset.value = String(amount);
        cells.forEach((cell, index) => cell.classList.toggle('filled', index < Math.round(amount / 10)));
        meter.setAttribute('aria-valuenow', String(amount));
        meter.classList.toggle('critical', amount < 25);
        const text = this.hudValues.get(key)!;
        if (text.textContent !== String(amount)) text.textContent = String(amount);
      };
      const setText = (element: HTMLElement, value: string) => {
        if (element.textContent !== value) element.textContent = value;
      };
      setMeter('fire', S.fire);
      setMeter('temp', me.temp);
      setMeter('stam', me.stam);
      setText(this.domTimerValue, timerText);
      this.domTimer.style.left = `${10 * this.pixelScale}px`;
      this.domTimer.style.top = `${3 * this.pixelScale}px`;
      this.domHud.style.left = `${10 * this.pixelScale}px`;
      this.domHud.style.top = `${this.domTimer.offsetTop + this.domTimer.offsetHeight + 3 * this.pixelScale}px`;
      this.domExtra.style.left = `${10 * this.pixelScale}px`;
      this.domExtra.style.top = `${this.domHud.offsetTop + this.domHud.offsetHeight + 2 * this.pixelScale}px`;
      for (let i = 0; i < this.domSlots.length; i++) {
        const item = itemIcon[me.inv[i] as string], image = this.domSlots[i];
        if (image.hidden === !!item) image.hidden = !item;
        if (item && image.dataset.item !== item) { image.src = iconURL(item); image.dataset.item = item; }
      }
      setText(this.domPot, `Nồi ${potTxt}`);
      setText(this.domTorch, me.torch > 0 ? `Đuốc ${me.torch.toFixed(0)}s` : '');
      setText(this.domWarmth, me.buff > 0 ? `Ấm ${me.buff.toFixed(0)}s` : '');
      this.domTorch.parentElement!.hidden = me.torch <= 0;
      this.domWarmth.parentElement!.hidden = me.buff <= 0;
      setText(this.domRoom, `Phòng ${S.code} - ${S.players.size} người`);
      const hintImage = this.domHint.querySelector('img')!;
      setText(this.domHintText, hint ? hint[1] : '');
      const hintDisplay = hint ? 'flex' : 'none';
      if (this.domHint.style.display !== hintDisplay) this.domHint.style.display = hintDisplay;
      if (hint && hintImage.dataset.icon !== hint[0]) { hintImage.src = iconURL(hint[0]); hintImage.dataset.icon = hint[0]; }
      setText(this.domMessage, message);
      this.domMessage.style.left = `${w * this.pixelScale / 2}px`;
      this.domMessage.style.bottom = `${8 * this.pixelScale}px`;
    }
    // vòng đánh dấu bản thân + mũi tên chỉ về đống lửa
    const A = this.arrow; A.clear(); A.lineStyle(2, 0xffffff, 0.5).strokeCircle(this.p.x, this.p.y + 10, 19);
    const dxh = C.HEARTH.x - this.p.x, dyh = C.HEARTH.y - this.p.y, dh = Math.hypot(dxh, dyh);
    if (S.status === 'playing' && dh > Math.max(150, this.radius() * 0.9)) {
      const ux = dxh / dh, uy = dyh / dh, cx = this.p.x + ux * 60, cy = this.p.y + uy * 60, pulse = 0.5 + 0.5 * Math.sin(this.time.now / 180);
      A.fillStyle(0xffa94d, (me.temp < 50 ? 0.7 : 0.4) + 0.3 * pulse).fillTriangle(cx + ux * 13, cy + uy * 13, cx - ux * 8 - uy * 10, cy - uy * 8 + ux * 10, cx - ux * 8 + uy * 10, cy - uy * 8 - ux * 10);
    }
  }
}
