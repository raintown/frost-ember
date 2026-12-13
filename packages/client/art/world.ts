import type { PixelSprite } from './samples';

type SpriteGrid = string[][];

const grid = (width: number, height: number): SpriteGrid =>
  Array.from({ length: height }, () => Array<string>(width).fill('.'));

function paint(target: SpriteGrid, x: number, y: number, color: string) {
  if (target[y] && x >= 0 && x < target[y].length) target[y][x] = color;
}

function rectangle(target: SpriteGrid, x: number, y: number, width: number, height: number, color: string) {
  for (let py = y; py < y + height; py++) {
    for (let px = x; px < x + width; px++) paint(target, px, py, color);
  }
}

function finish(target: SpriteGrid, colors: Record<string, string>): PixelSprite {
  const rows = target.map(row => row.join('')), used = new Set(rows.join('').replace(/\./g, ''));
  const usedColors: Record<string, string> = {};
  for (const symbol of used) usedColors[symbol] = colors[symbol];
  return { width: target[0].length, height: target.length, colors: usedColors, rows };
}

function skin(kind: 'explorer' | 'robot' | 'hunter' | 'snowman'): PixelSprite {
  const image = grid(20, 24), colors = {
    K: '#151322', H: '#3a2118', C: '#f5d6a9', I: '#dfe8ee', M: '#8e949c',
    B: '#27335d', F: '#526b89', G: '#2f5a45', W: '#693a2d', E: '#b4502a',
    O: '#e89a4a', Y: '#ffd36a', R: '#8f2227',
  };
  const face = kind === 'robot' ? 'M' : kind === 'snowman' ? 'I' : 'C';
  const coat = kind === 'explorer' ? 'G' : kind === 'robot' ? 'B' : kind === 'hunter' ? 'F' : 'I';
  const trim = kind === 'explorer' ? 'O' : kind === 'robot' ? 'Y' : kind === 'hunter' ? 'I' : 'R';
  const hair = kind === 'hunter' ? 'B' : kind === 'snowman' ? 'K' : 'H';

  rectangle(image, 6, 18, 3, 4, 'K'); rectangle(image, 11, 18, 3, 4, 'K');
  rectangle(image, 6, 19, 2, 3, kind === 'snowman' ? 'I' : 'W');
  rectangle(image, 12, 19, 2, 3, kind === 'snowman' ? 'I' : 'W');
  rectangle(image, 5, 21, 4, 2, 'K'); rectangle(image, 11, 21, 4, 2, 'K');

  const torsoRows = [
    [6, 13], [4, 15], [3, 16], [2, 17], [2, 17], [2, 17], [3, 16], [4, 15],
  ];
  torsoRows.forEach(([left, right], row) => {
    for (let x = left; x <= right; x++) paint(image, x, 10 + row, x === left || x === right ? 'K' : coat);
  });
  rectangle(image, 4, 11, 12, 2, trim);
  rectangle(image, 9, 14, 2, 2, kind === 'robot' ? 'Y' : 'K');
  if (kind === 'explorer') { rectangle(image, 4, 16, 2, 2, 'W'); rectangle(image, 14, 16, 2, 2, 'W'); }
  if (kind === 'snowman') { rectangle(image, 4, 14, 12, 2, 'I'); rectangle(image, 9, 14, 2, 2, 'O'); }

  rectangle(image, 4, 3, 12, 8, hair);
  rectangle(image, 5, 4, 10, 6, face);
  rectangle(image, 7, 7, 2, 2, 'K'); rectangle(image, 12, 7, 2, 2, 'K');
  if (kind === 'robot') {
    rectangle(image, 6, 5, 8, 1, 'I');
    rectangle(image, 8, 7, 2, 2, 'Y'); rectangle(image, 12, 7, 2, 2, 'Y');
  } else if (kind === 'snowman') {
    rectangle(image, 9, 8, 2, 2, 'O');
    rectangle(image, 6, 3, 8, 1, 'I');
  }

  if (kind === 'explorer') {
    rectangle(image, 4, 1, 12, 3, 'G'); rectangle(image, 6, 0, 8, 2, 'O');
    rectangle(image, 5, 2, 10, 1, 'Y'); rectangle(image, 15, 2, 2, 3, 'W');
  } else if (kind === 'robot') {
    rectangle(image, 4, 1, 12, 3, 'M'); rectangle(image, 6, 0, 8, 2, 'B');
    rectangle(image, 9, 0, 2, 1, 'Y'); rectangle(image, 10, -2, 1, 3, 'M');
  } else if (kind === 'hunter') {
    rectangle(image, 3, 1, 14, 4, 'B'); rectangle(image, 5, 0, 10, 3, 'I');
    rectangle(image, 2, 4, 3, 5, 'F'); rectangle(image, 15, 4, 3, 5, 'F');
    rectangle(image, 4, 1, 12, 1, 'I');
  } else {
    rectangle(image, 5, 0, 10, 2, 'K'); rectangle(image, 7, -2, 6, 3, 'K');
    rectangle(image, 8, 2, 4, 1, 'O'); rectangle(image, 5, 1, 10, 1, 'R');
  }
  return finish(image, colors);
}

function tree(): PixelSprite {
  const image = grid(32, 38), colors = { K: '#151322', G: '#1f3d34', P: '#4a7f52', L: '#628f59', S: '#dfe8ee', F: '#aeb4b8', W: '#693a2d' };
  const tiers: [number, number, number][] = [[0, 13, 7], [8, 26, 11], [17, 35, 15]];
  for (const [top, bottom, maxHalf] of tiers) {
    for (let y = top; y <= bottom; y++) {
      const progress = (y - top) / (bottom - top);
      const half = Math.max(2, Math.floor(progress * maxHalf));
      for (let x = 16 - half; x <= 16 + half; x++) {
        const edge = x === 16 - half || x === 16 + half;
        paint(image, x, y, edge ? 'K' : (x + y) % 4 === 0 ? 'L' : progress < 0.35 ? 'G' : 'P');
        if (!edge && y < top + 3 && x < 16) paint(image, x, y, 'S');
      }
    }
  }
  rectangle(image, 14, 32, 4, 6, 'K'); rectangle(image, 15, 32, 2, 5, 'W');
  rectangle(image, 13, 37, 6, 1, 'K');
  return finish(image, colors);
}

function bush(): PixelSprite {
  const image = grid(22, 16), colors = { K: '#151322', G: '#1f3d34', P: '#4a7f52', L: '#628f59', R: '#8f2227', B: '#d4452a', Y: '#ffd36a' };
  const rows = ['.......GGGGGG.......', '.....GGPPPPGGGG.....', '...GGPPPPPPPPGGG....', '..GPPPPGPPPPPPPPG...', '.GPPPPPPPPPPPPPPPG..', 'GPPPPGPPPPPPPPPPPPG.', 'GPPPPPPPPPPPGPPPPPPG', '.GPPPPPPPPPPPPPPPG..', '..GPPPPPPPPPPPPPG...', '...GGPPPPPPPPGGG....', '.....GGPPPPGGG......', '.......GGGG.........'];
  rows.forEach((row, y) => [...row].forEach((value, x) => paint(image, x, y + 1, value === 'G' ? (x === 0 || x === 21 ? 'K' : 'G') : value)));
  [[5, 5], [15, 4], [9, 9], [18, 8], [3, 8]].forEach(([x, y], i) => {
    paint(image, x, y, 'K'); paint(image, x + 1, y, i % 2 ? 'R' : 'B'); paint(image, x, y + 1, 'B');
  });
  rectangle(image, 10, 14, 2, 2, 'K');
  return finish(image, colors);
}

function rock(): PixelSprite {
  const image = grid(28, 20), colors = { K: '#151322', D: '#3b4654', M: '#5a5e67', L: '#8e949c', S: '#dfe8ee', F: '#f4f8fb' };
  const left = [10, 7, 5, 3, 2, 1, 0, 0, 1, 2, 4, 7, 10];
  const right = [17, 20, 22, 24, 25, 26, 27, 27, 26, 25, 23, 20, 17];
  left.forEach((x0, y) => {
    for (let x = x0; x <= right[y]; x++) {
      const edge = x === x0 || x === right[y] || y === left.length - 1;
      paint(image, x, y + 4, edge ? 'K' : x < 10 ? 'L' : x > 19 ? 'D' : 'M');
    }
  });
  rectangle(image, 8, 7, 5, 1, 'F'); rectangle(image, 5, 9, 4, 1, 'S');
  rectangle(image, 17, 12, 4, 1, 'L');
  return finish(image, colors);
}

function drift(): PixelSprite {
  const image = grid(18, 8), colors = { K: '#151322', D: '#3a2118', W: '#693a2d', M: '#845b41', L: '#c29677', S: '#dfe8ee' };
  rectangle(image, 2, 1, 14, 6, 'K'); rectangle(image, 1, 2, 16, 4, 'W');
  rectangle(image, 3, 2, 11, 1, 'L'); rectangle(image, 3, 4, 12, 2, 'M');
  rectangle(image, 0, 3, 3, 2, 'D'); rectangle(image, 15, 2, 3, 3, 'D');
  paint(image, 5, 2, 'S'); paint(image, 11, 5, 'D');
  return finish(image, colors);
}

function hearth(): PixelSprite {
  const image = grid(40, 22), colors = { K: '#151322', D: '#3a2118', W: '#693a2d', M: '#845b41', L: '#ae755b', O: '#e89a4a', Y: '#ffd36a', F: '#fff1b8' };
  rectangle(image, 5, 11, 30, 8, 'K'); rectangle(image, 7, 12, 26, 5, 'D');
  rectangle(image, 8, 13, 10, 3, 'W'); rectangle(image, 21, 13, 10, 3, 'W');
  rectangle(image, 4, 15, 32, 5, 'K'); rectangle(image, 6, 16, 28, 2, 'M');
  rectangle(image, 10, 17, 8, 2, 'W'); rectangle(image, 22, 17, 8, 2, 'W');
  [[17, 4], [14, 7], [20, 7], [17, 9]].forEach(([x, y], i) => rectangle(image, x, y, i === 1 ? 3 : 5, i === 1 ? 8 : 9, i % 2 ? 'O' : 'Y'));
  rectangle(image, 17, 6, 4, 7, 'F'); rectangle(image, 17, 13, 5, 2, 'O');
  rectangle(image, 1, 20, 38, 1, 'D');
  return finish(image, colors);
}

function pot(): PixelSprite {
  const image = grid(28, 24), colors = { K: '#151322', D: '#3b4654', M: '#5a5e67', L: '#8e949c', C: '#f5d6a9', Y: '#ffd36a', W: '#693a2d' };
  rectangle(image, 4, 2, 20, 3, 'K'); rectangle(image, 5, 3, 18, 1, 'L');
  rectangle(image, 6, 5, 16, 15, 'K'); rectangle(image, 4, 7, 20, 10, 'K');
  rectangle(image, 6, 6, 16, 12, 'M'); rectangle(image, 5, 8, 18, 8, 'D');
  rectangle(image, 7, 6, 14, 2, 'C'); rectangle(image, 8, 7, 12, 1, 'Y');
  rectangle(image, 8, 18, 12, 2, 'K'); rectangle(image, 10, 20, 8, 2, 'W');
  rectangle(image, 1, 8, 4, 4, 'K'); rectangle(image, 23, 8, 4, 4, 'K');
  rectangle(image, 2, 9, 2, 2, 'L'); rectangle(image, 24, 9, 2, 2, 'L');
  return finish(image, colors);
}

function monster(brute = false): PixelSprite {
  const width = brute ? 32 : 20, height = brute ? 30 : 22, image = grid(width, height);
  const colors = { K: '#151322', D: '#1c1430', P: '#2f2250', V: '#5b3f8c', L: '#8a6bc4', I: '#f4f8fb', R: '#d4452a' };
  const cx = Math.floor(width / 2);
  for (let y = 2; y < height - 4; y++) {
    const ratio = (y - 2) / (height - 6), half = Math.floor((brute ? 13 : 8) * (0.45 + ratio * 0.55));
    for (let x = cx - half; x <= cx + half; x++) {
      const edge = x === cx - half || x === cx + half || y === 2;
      paint(image, x, y, edge ? 'K' : (x + y) % 5 === 0 ? 'V' : 'P');
    }
  }
  rectangle(image, cx - (brute ? 7 : 5), 7, brute ? 4 : 3, 3, 'I');
  rectangle(image, cx + (brute ? 3 : 2), 7, brute ? 4 : 3, 3, 'I');
  rectangle(image, cx - (brute ? 6 : 4), 8, 2, 2, 'K');
  rectangle(image, cx + (brute ? 4 : 3), 8, 2, 2, 'K');
  rectangle(image, cx - 1, 12, 2, 3, 'R');
  [cx - (brute ? 11 : 7), cx + (brute ? 9 : 5)].forEach((x, i) => {
    rectangle(image, x, height - 7, 3, 4, i ? 'D' : 'P');
    rectangle(image, i ? cx + (brute ? 5 : 3) : cx - (brute ? 8 : 6), height - 4, 4, 2, 'K');
  });
  return finish(image, colors);
}

function flame(frame: number): PixelSprite {
  const image = grid(12, 14), colors = { K: '#151322', E: '#b4502a', O: '#e89a4a', Y: '#ffd36a', F: '#fff1b8' };
  for (let y = 0; y < 12; y++) {
    const half = Math.floor((y + (frame === 1 && y % 3 === 0 ? 2 : 0)) * 0.42) + 1;
    for (let x = 6 - half; x <= 6 + half; x++) {
      const edge = x === 6 - half || x === 6 + half;
      paint(image, x, y, edge ? 'K' : y < 6 ? 'O' : 'E');
    }
  }
  rectangle(image, 3, 7, 6, 5, 'Y');
  rectangle(image, 5 + (frame === 2 ? 1 : 0), 8, 2, 3, 'F');
  rectangle(image, 3, 12, 6, 2, 'E');
  return finish(image, colors);
}

function ground(): PixelSprite {
  const size = 256, lattice = 8, image = grid(size, size);
  const colors = { N: '#526b89', F: '#7b93ac', S: '#aeb4b8' };
  let seed = 43;
  const random = () => { seed = seed * 16807 % 2147483647; return (seed - 1) / 2147483646; };
  const values = Array.from({ length: lattice * lattice }, random);
  const sample = (x: number, y: number) => values[(y % lattice) * lattice + (x % lattice)];
  const smooth = (value: number) => value * value * (3 - 2 * value);

  // Periodic noise creates broad terrain patches without visible tile seams.
  for (let y = 0; y < size; y++) {
    const fy = (y === size - 1 ? 0 : y) / (size / lattice), y0 = Math.floor(fy), ty = smooth(fy - y0);
    for (let x = 0; x < size; x++) {
      const fx = (x === size - 1 ? 0 : x) / (size / lattice), x0 = Math.floor(fx), tx = smooth(fx - x0);
      const top = sample(x0, y0) * (1 - tx) + sample(x0 + 1, y0) * tx;
      const bottom = sample(x0, y0 + 1) * (1 - tx) + sample(x0 + 1, y0 + 1) * tx;
      const noise = top * (1 - ty) + bottom * ty;
      const color = noise < 0.08 ? 'N' : noise < 0.88 ? 'F' : 'S';
      paint(image, x, y, color);
    }
  }
  return finish(image, colors);
}

function wind(): PixelSprite {
  const image = grid(24, 16), colors = { K: '#151322', F: '#526b89', S: '#dfe8ee', I: '#f4f8fb' };
  const bands = [[3, 16], [1, 20], [4, 22], [2, 18], [0, 15], [2, 20], [5, 23]];
  bands.forEach(([left, right], row) => {
    for (let x = left; x <= right; x++) {
      if ((x + row) % 5 === 0) continue;
      paint(image, x, row + 4, (x + row) % 4 === 0 ? 'I' : x % 3 === 0 ? 'S' : 'F');
    }
  });
  rectangle(image, 5, 1, 14, 1, 'F'); rectangle(image, 8, 2, 9, 1, 'S');
  rectangle(image, 2, 12, 13, 1, 'F'); rectangle(image, 0, 13, 8, 1, 'S');
  paint(image, 19, 12, 'K'); paint(image, 20, 11, 'K'); paint(image, 21, 10, 'K');
  return finish(image, colors);
}

function shadow(): PixelSprite {
  const image = grid(12, 4), colors = { K: '#151322', D: '#1b2247', B: '#27335d' };
  rectangle(image, 3, 0, 6, 1, 'K');
  rectangle(image, 1, 1, 10, 1, 'D');
  rectangle(image, 2, 2, 8, 1, 'B');
  rectangle(image, 4, 3, 4, 1, 'D');
  return finish(image, colors);
}

export const worldArt: Record<string, PixelSprite> = {
  skin_explorer: skin('explorer'),
  skin_robot: skin('robot'),
  skin_hunter: skin('hunter'),
  skin_snowman: skin('snowman'),
  tree: tree(),
  bush: bush(),
  rock: rock(),
  drift: drift(),
  hearth: hearth(),
  pot: pot(),
  lurker: monster(),
  brute: monster(true),
  flame_0: flame(0),
  flame_1: flame(1),
  flame_2: flame(2),
  ground: ground(),
  wind: wind(),
  shadow: shadow(),
};
