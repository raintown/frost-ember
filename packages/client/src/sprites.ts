// Pixel-art lo-fi vẽ bằng code (không cần file ảnh). Mỗi ký tự = 1 pixel, '.' = trong suốt.
import { ICONS, ICON_PAL } from './icons';
import { samples } from '../art/samples';
import { worldArt } from '../art/world';

interface Spr { rows: string[]; pal: Record<string, string>; scale: number }
const toSprite = (sprite: (typeof worldArt)[string]): Spr => ({ rows: sprite.rows, pal: sprite.colors, scale: 1 });
export const SPRITES: Record<string, Spr> = Object.fromEntries(Object.entries(worldArt).map(([key, sprite]) => [key, toSprite(sprite)]));
SPRITES.flame = SPRITES.flame_0;
SPRITES.skin_default = SPRITES.skin_explorer;
SPRITES.skin_bear = SPRITES.skin_robot;
SPRITES.skin_penguin = SPRITES.skin_hunter;
SPRITES.skin_mage = SPRITES.skin_snowman;
for (const [k, rows] of Object.entries(ICONS)) SPRITES['ic_' + k] = { rows, pal: ICON_PAL, scale: 1 }; // icon 9x9; Phaser phóng to theo số nguyên
const urls = new Map<string, string>();
export const iconURL = (id: string, scale = 3) => { const k = id + scale; let u = urls.get(k); if (!u) { u = spriteCanvas('ic_' + id, scale).toDataURL(); urls.set(k, u); } return u; };
/** <img> pixel-art cho HTML (menu, hướng dẫn, thanh nút) */
export const ico = (id: string, scale = 3) => `<img class="ic" alt="" src="${iconURL(id, scale)}">`;
const SKIN_TEXTURES: Record<string, string> = {
  explorer: 'skin_explorer', ember_robot: 'skin_robot', snow_hunter: 'skin_hunter', snowman: 'skin_snowman',
  default: 'skin_explorer', bear: 'skin_robot', penguin: 'skin_hunter', mage: 'skin_snowman',
};
export const skinKey = (id?: string) => SKIN_TEXTURES[id ?? 'explorer'] ?? 'skin_explorer';

export function spriteCanvas(key: string, scaleOverride?: number): HTMLCanvasElement {
  const s = SPRITES[key], sc = scaleOverride ?? s.scale, c = document.createElement('canvas');
  c.width = s.rows[0].length * sc; c.height = s.rows.length * sc;
  const g = c.getContext('2d')!;
  s.rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.' && s.pal[ch]) { g.fillStyle = s.pal[ch]; g.fillRect(x * sc, y * sc, sc, sc); } }));
  return c;
}
export const previewCanvas = (skin: string, scale = 5) => spriteCanvas(skinKey(skin), scale);
export function sampleCanvas(name: keyof typeof samples, scale = 1): HTMLCanvasElement {
  const sprite = samples[name], canvas = document.createElement('canvas');
  canvas.width = sprite.width * scale; canvas.height = sprite.height * scale;
  const context = canvas.getContext('2d')!;
  sprite.rows.forEach((row, y) => [...row].forEach((symbol, x) => {
    if (symbol === '.') return;
    context.fillStyle = sprite.colors[symbol];
    context.fillRect(x * scale, y * scale, scale, scale);
  }));
  return canvas;
}
