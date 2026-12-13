// Dynamic Audio Engine — lo-fi tạo bằng WebAudio (không cần file nhạc). BPM/hợp âm đổi theo Phase.
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
// [notes[], root] cho 4 ô nhịp, mỗi Phase 1 chuỗi hợp âm riêng
const PROG: [number[], number][][] = [
  [[[57, 60, 64, 67], 45], [[53, 57, 60, 64], 41], [[60, 64, 67, 71], 48], [[55, 59, 62, 65], 43]],
  [[[62, 65, 69, 72], 38], [[58, 62, 65, 69], 34], [[53, 57, 60, 64], 41], [[60, 64, 67, 72], 48]],
  [[[64, 67, 71, 74], 40], [[60, 64, 67, 71], 48], [[57, 60, 64, 67], 45], [[59, 63, 66, 69], 47]],
  [[[57, 60, 64, 69], 45], [[53, 57, 60, 65], 41], [[60, 64, 67, 72], 48], [[52, 56, 59, 64], 40]],
];
const BPM = [75, 90, 110, 130], WIND = [0.015, 0.035, 0.08, 0.13];

class AudioEngine {
  private ctx: AudioContext | null = null; private master!: GainNode; private wind!: GainNode;
  private noise!: AudioBuffer; private phase = 0; private step = 0; private nextT = 0; muted = localStorage.getItem('fe_mute') === '1';

  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    try {
      const ctx = this.ctx = new AudioContext();
      this.master = ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.7; this.master.connect(ctx.destination);
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const w = ctx.createBufferSource(); w.buffer = this.noise; w.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = 0.6;
      this.wind = ctx.createGain(); this.wind.gain.value = WIND[0]; w.connect(bp).connect(this.wind).connect(this.master); w.start();
      this.nextT = ctx.currentTime + 0.1; setInterval(() => this.schedule(), 50);
    } catch { this.ctx = null; }
  }
  setPhase(i: number) {
    if (i === this.phase) return; this.phase = i;
    if (this.ctx) this.wind.gain.setTargetAtTime(WIND[i], this.ctx.currentTime, 1.2);
  }
  toggleMute() { this.muted = !this.muted; localStorage.setItem('fe_mute', this.muted ? '1' : '0'); if (this.ctx) this.master.gain.value = this.muted ? 0 : 0.7; return this.muted; }

  private env(g: GainNode, t: number, a: number, d: number, peak: number) {
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  }
  private tone(freq: number, t: number, dur: number, type: OscillatorType, vol: number, lp = 2000, attack = 0.02) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
    o.type = type; o.frequency.value = freq; f.type = 'lowpass'; f.frequency.value = lp;
    this.env(g, t, attack, dur, vol); o.connect(f).connect(g).connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }
  private burst(t: number, dur: number, type: BiquadFilterType, freq: number, vol: number) {
    const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.value = freq; this.env(g, t, 0.003, dur, vol);
    s.connect(f).connect(g).connect(this.master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  private schedule() {
    const c = this.ctx; if (!c) return;
    const sixteenth = 60 / BPM[this.phase] / 4;
    while (this.nextT < c.currentTime + 0.15) {
      const st = this.step % 16, bar = Math.floor(this.step / 16) % 4, p = this.phase;
      const t = this.nextT + (st % 2 ? sixteenth * 0.28 : 0); // swing
      const [notes, root] = PROG[p][bar];
      if (st === 0) notes.forEach((n, i) => this.tone(mtof(n) * (i % 2 ? 1.003 : 0.997), t, sixteenth * 15, 'triangle', 0.045, 900, 0.12));
      if (st === 0 || st === 8 || (p >= 2 && st === 14)) this.tone(mtof(root), t, sixteenth * 6, 'sine', 0.16, 400, 0.01);
      if (st === 0 || st === 10 || (p >= 2 && (st === 6 || st === 14))) { // kick
        const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
        this.env(g, t, 0.003, 0.18, 0.28); o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.2);
      }
      if (st === 4 || st === 12) this.burst(t, 0.12, 'bandpass', 1800, p >= 1 ? 0.12 : 0.07); // snare
      if (p >= 3 || st % 2 === 0) this.burst(t, 0.04, 'highpass', 7000, 0.03 + Math.random() * 0.03); // hi-hat
      if (p >= 1 && st % 4 === 2 && Math.random() < 0.4) this.tone(mtof(notes[Math.floor(Math.random() * 4)] + 12), t, sixteenth * 3, 'sine', 0.05, 2500, 0.01); // melody
      if (Math.random() < 0.08) this.burst(t, 0.015, 'highpass', 3000, 0.04); // vinyl crackle
      this.nextT += sixteenth; this.step++;
    }
  }
  // --- SFX ---
  private now() { return this.ctx ? this.ctx.currentTime : 0; }
  chop() { if (!this.ctx) return; const t = this.now(); this.burst(t, 0.08, 'bandpass', 700, 0.25); this.tone(120, t, 0.12, 'sine', 0.25, 300, 0.002); }
  crackle(intensity: number) { if (!this.ctx) return; const t = this.now(); this.burst(t, 0.02 + Math.random() * 0.03, 'highpass', 2500 + Math.random() * 3000, 0.05 + intensity * 0.08); }
  ping() { if (!this.ctx) return; const t = this.now(); this.tone(660, t, 0.15, 'sine', 0.12, 4000); this.tone(880, t + 0.1, 0.2, 'sine', 0.12, 4000); }
  swing() { if (!this.ctx) return; this.burst(this.now(), 0.12, 'highpass', 1500, 0.12); }
  hit() { if (!this.ctx) return; const t = this.now(); this.burst(t, 0.1, 'lowpass', 400, 0.3); this.tone(80, t, 0.15, 'sine', 0.2, 300, 0.002); }
  ignite() { if (!this.ctx) return; const t = this.now(); this.burst(t, 0.6, 'bandpass', 900, 0.2); this.tone(110, t, 0.7, 'sine', 0.2, 300, 0.02); for (let i = 0; i < 5; i++) this.burst(t + 0.1 + i * 0.09, 0.03, 'highpass', 3500, 0.07); }
  growl() { if (!this.ctx) return; const t = this.now(); this.tone(55, t, 1.4, 'sawtooth', 0.1, 220, 0.25); this.tone(58, t, 1.4, 'sawtooth', 0.08, 200, 0.3); }
  chime() { if (!this.ctx) return; const t = this.now(); [880, 1175, 1760].forEach((f, i) => this.tone(f, t + i * 0.07, 0.35, 'sine', 0.09, 5000)); }
}
export const audio = new AudioEngine();
