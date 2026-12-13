// Vẽ hộp pixel góc cắt và nút vuông đầy đủ với viền nổi.
import Phaser from 'phaser';
type G = Phaser.GameObjects.Graphics;

export function pxBox(g: G, x: number, y: number, w: number, h: number, color: number, alpha = 1, step = 4) {
  g.fillStyle(color, alpha); g.fillRect(x + step, y, w - 2 * step, h); g.fillRect(x, y + step, w, h - 2 * step);
}
export function pxButton(g: G, cx: number, cy: number, r: number, base: number, light: number, dark: number, alpha = 1) {
  const x = cx - r, y = cy - r, w = 2 * r, bevel = Math.min(2, Math.floor(r / 4));
  g.fillStyle(0x0b1020, alpha).fillRect(x - bevel, y - bevel, w + bevel * 2, w + bevel * 2);
  g.fillStyle(base, alpha).fillRect(x, y, w, w);
  g.fillStyle(light, alpha); g.fillRect(x, y, w, bevel); g.fillRect(x, y, bevel, w);
  g.fillStyle(dark, alpha); g.fillRect(x, y + w - bevel, w, bevel); g.fillRect(x + w - bevel, y, bevel, w);
}
