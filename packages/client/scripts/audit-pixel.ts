import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { samples } from '../art/samples';
import { worldArt } from '../art/world';

interface Palette {
  gridScales: number[];
  families: { name: string; colors: string[] }[];
}

const scriptDir = dirname(fileURLToPath(import.meta.url));
const artDir = resolve(scriptDir, '../art');
const palette = JSON.parse(await readFile(resolve(artDir, 'palette.json'), 'utf8')) as Palette;
const errors: string[] = [];
const paletteColors = new Set(palette.families.flatMap(family => family.colors.map(color => color.toLowerCase())));
const allColors = palette.families.flatMap(family => family.colors);

if (allColors.length !== 41 || paletteColors.size !== 41) {
  errors.push(`palette must contain 41 unique colors; found ${paletteColors.size}`);
}
if (palette.gridScales.join(',') !== '2,3,4') {
  errors.push('gridScales must be [2, 3, 4]');
}
for (const family of palette.families) {
  for (const color of family.colors) {
    if (!/^#[0-9a-f]{6}$/i.test(color)) errors.push(`${family.name}: invalid hex color ${color}`);
  }
}

const sprites = Object.entries({ ...samples, ...worldArt });
for (const [name, sprite] of sprites) {
  if (!Number.isInteger(sprite.width) || sprite.width < 1 || !Number.isInteger(sprite.height) || sprite.height < 1) {
    errors.push(`${name}: dimensions must be positive integers`);
  }
  if (sprite.rows.length !== sprite.height) errors.push(`${name}: expected ${sprite.height} rows, found ${sprite.rows.length}`);
  const used = new Set<string>();
  for (const [symbol, color] of Object.entries(sprite.colors)) {
    if (symbol.length !== 1 || symbol === '.') errors.push(`${name}: color keys must be single non-transparent characters`);
    if (!paletteColors.has(color.toLowerCase())) errors.push(`${name}: ${symbol} uses color ${color} outside the palette`);
  }
  for (const [y, row] of sprite.rows.entries()) {
    if (row.length !== sprite.width) errors.push(`${name}: row ${y + 1} has width ${row.length}, expected ${sprite.width}`);
    for (const symbol of row) {
      if (symbol === '.') continue;
      const color = sprite.colors[symbol];
      if (!color) {
        errors.push(`${name}: row ${y + 1} uses undefined symbol "${symbol}"`);
        continue;
      }
      used.add(symbol);
    }
  }
  if (Object.keys(sprite.colors).length > 12 || used.size > 12) errors.push(`${name}: maximum is 12 colors`);
}

if (errors.length) {
  console.error(`Pixel audit failed (${errors.length} issue${errors.length === 1 ? '' : 's'}):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  const png = renderContactSheet(sprites);
  const output = resolve(artDir, 'contact-sheet.png');
  const publicArtDir = resolve(scriptDir, '../public/art');
  await mkdir(artDir, { recursive: true });
  await mkdir(publicArtDir, { recursive: true });
  await writeFile(output, png);
  for (const scale of [1, 2, 3, 4]) {
    const logo = renderSprite(samples.logo, scale);
    await writeFile(resolve(artDir, `logo-${scale}x.png`), encodePng(logo.width, logo.height, logo.pixels));
  }
  const frame = renderSprite(samples.frame, 1);
  await writeFile(resolve(artDir, 'frame.png'), encodePng(frame.width, frame.height, frame.pixels));
  await writeFile(resolve(publicArtDir, 'frame.png'), encodePng(frame.width, frame.height, frame.pixels));
  console.log(`Pixel audit passed: ${sprites.length} sprites, ${paletteColors.size} palette colors.`);
  console.log(`Generated logos (1x-4x), nine-slice frame, and contact sheet: ${output}`);
}

function renderSprite(sprite: (typeof samples)[string], scale: number) {
  const width = sprite.width * scale, height = sprite.height * scale;
  const pixels = Buffer.alloc(width * height * 4);
  for (let y = 0; y < sprite.height; y++) {
    for (let x = 0; x < sprite.width; x++) {
      const symbol = sprite.rows[y][x];
      if (symbol !== '.') rect(pixels, width, x * scale, y * scale, scale, scale, rgba(sprite.colors[symbol]));
    }
  }
  return { width, height, pixels };
}

function renderContactSheet(entries: [string, (typeof samples)[string]][]): Buffer {
  const scale = 6, margin = 12, gap = 12, labelHeight = 16;
  const columns = Math.min(4, entries.length), rows = Math.ceil(entries.length / columns);
  const cellWidth = Math.max(...entries.map(([, sprite]) => sprite.width)) * scale + margin * 2;
  const cellHeight = Math.max(...entries.map(([, sprite]) => sprite.height)) * scale + margin * 2 + labelHeight;
  const width = columns * cellWidth + (columns - 1) * gap + margin * 2;
  const height = rows * cellHeight + (rows - 1) * gap + margin * 2;
  const background = rgba('#1b2247'), panel = rgba('#1d242f'), border = rgba('#8e949c');
  const image = Buffer.alloc(width * height * 4);
  fill(image, width, height, background);

  entries.forEach(([name, sprite], index) => {
    const column = index % columns, row = Math.floor(index / columns);
    const x0 = margin + column * (cellWidth + gap), y0 = margin + row * (cellHeight + gap);
    rect(image, width, x0, y0, cellWidth, cellHeight, panel);
    rect(image, width, x0, y0, cellWidth, 3, border);
    rect(image, width, x0, y0 + cellHeight - 3, cellWidth, 3, border);
    rect(image, width, x0, y0, 3, cellHeight, border);
    rect(image, width, x0 + cellWidth - 3, y0, 3, cellHeight, border);
    const artX = x0 + Math.floor((cellWidth - sprite.width * scale) / 2);
    const artY = y0 + margin;
    for (let y = 0; y < sprite.height; y++) {
      for (let x = 0; x < sprite.width; x++) {
        const symbol = sprite.rows[y][x];
        if (symbol !== '.') rect(image, width, artX + x * scale, artY + y * scale, scale, scale, rgba(sprite.colors[symbol]));
      }
    }
    const label = name.startsWith('skin_') ? name.slice(5) : name;
    drawLabel(image, width, x0 + margin, y0 + cellHeight - margin - 10, label.toUpperCase().slice(0, 8));
    console.log(`Contact sheet panel ${index + 1}: ${name} (${sprite.width}x${sprite.height})`);
  });
  return encodePng(width, height, image);
}

function drawLabel(image: Buffer, stride: number, x: number, y: number, text: string) {
  const glyphs: Record<string, string[]> = {
    A: ['010', '101', '111', '101', '101'], B: ['110', '101', '110', '101', '110'],
    C: ['011', '100', '100', '100', '011'], D: ['110', '101', '101', '101', '110'],
    E: ['111', '100', '110', '100', '111'], F: ['111', '100', '110', '100', '100'],
    G: ['011', '100', '101', '101', '011'], H: ['101', '101', '111', '101', '101'],
    I: ['111', '010', '010', '010', '111'], J: ['001', '001', '001', '101', '010'],
    K: ['101', '101', '110', '101', '101'], L: ['100', '100', '100', '100', '111'],
    M: ['101', '111', '111', '101', '101'], N: ['101', '111', '111', '111', '101'],
    O: ['010', '101', '101', '101', '010'], P: ['110', '101', '110', '100', '100'],
    Q: ['010', '101', '101', '111', '011'], R: ['110', '101', '110', '101', '101'],
    S: ['011', '100', '010', '001', '110'], T: ['111', '010', '010', '010', '010'],
    U: ['101', '101', '101', '101', '111'], V: ['101', '101', '101', '101', '010'],
    W: ['101', '101', '111', '111', '101'], X: ['101', '101', '010', '101', '101'],
    Y: ['101', '101', '010', '010', '010'], Z: ['111', '001', '010', '100', '111'],
  };
  const ink = rgba('#f5d6a9');
  let cursor = x;
  for (const char of text) {
    for (const [row, bits] of (glyphs[char] ?? []).entries()) {
      for (let col = 0; col < bits.length; col++) {
        if (bits[col] === '1') rect(image, stride, cursor + col * 2, y + row * 2, 2, 2, ink);
      }
    }
    cursor += 8;
  }
}

function rgba(hex: string): [number, number, number, number] {
  return [1, 3, 5].map(offset => parseInt(hex.slice(offset, offset + 2), 16)).concat(255) as [number, number, number, number];
}

function fill(image: Buffer, width: number, height: number, color: [number, number, number, number]) {
  rect(image, width, 0, 0, width, height, color);
}

function rect(image: Buffer, stride: number, x: number, y: number, width: number, height: number, color: [number, number, number, number]) {
  for (let py = y; py < y + height; py++) {
    for (let px = x; px < x + width; px++) {
      const offset = (py * stride + px) * 4;
      image.set(color, offset);
    }
  }
}

function encodePng(width: number, height: number, pixels: Buffer): Buffer {
  const scanlines = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y++) {
    const target = y * (width * 4 + 1);
    scanlines[target] = 0;
    pixels.copy(scanlines, target + 1, y * width * 4, (y + 1) * width * 4);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(scanlines)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function chunk(type: string, data: Buffer): Buffer {
  const name = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, checksum]);
}

function crc32(data: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
