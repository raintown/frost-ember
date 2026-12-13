export interface PixelSprite {
  width: number;
  height: number;
  colors: Record<string, string>;
  rows: string[];
}

const LOGO_GLYPHS: Record<string, string[]> = {
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  '&': ['01100', '10010', '10010', '01100', '10101', '10010', '01101'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
};

function createLogo(): PixelSprite {
  const phrase = 'FROST & EMBER', width = phrase.length * 6, height = 9;
  const pixels = Array.from({ length: height }, () => Array<string>(width).fill('.'));
  let x = 0;
  for (const [index, letter] of [...phrase].entries()) {
    if (letter !== ' ') {
      const color = index < 5 ? 'I' : index === 6 ? 'C' : 'E';
      for (const [y, row] of LOGO_GLYPHS[letter].entries()) {
        for (let col = 0; col < row.length; col++) {
          if (row[col] !== '1') continue;
          pixels[y + 1][x + col + 1] = 'K';
          pixels[y][x + col] = color;
        }
      }
    }
    x += 6;
  }
  return {
    width,
    height,
    colors: { K: '#151322', I: '#dfe8ee', C: '#f5d6a9', E: '#e89a4a' },
    rows: pixels.map(row => row.join('')),
  };
}

function createFrame(): PixelSprite {
  const width = 16, height = 16;
  const rows = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => {
    const corner = (x < 4 || x >= 12) && (y < 4 || y >= 12);
    if (x >= 4 && x < 12 && y >= 4 && y < 12) return 'S';
    if ((x === 0 || x === 15 || y === 0 || y === 15) && corner) return 'M';
    if ((x === 1 || x === 14 || y === 1 || y === 14) && corner) return 'H';
    if (corner) return 'W';
    if (x === 0 || x === 15 || y === 0 || y === 15) return 'M';
    if (x === 1 || x === 14 || y === 1 || y === 14) return 'H';
    return 'W';
  }).join(''));
  return { width, height, colors: { M: '#8e949c', H: '#c29677', W: '#693a2d', S: '#1d242f' }, rows };
}

export const samples: Record<string, PixelSprite> = {
  logo: createLogo(),
  character: {
    width: 20,
    height: 24,
    colors: { K: '#151322', S: '#7b93ac', C: '#f5d6a9', E: '#b4502a' },
    rows: [
      '......KKKKKKKK......',
      '.....KKKKKKKKKK.....',
      '....KKKKKKKKKKKK....',
      '....KKSSSSSSSSKK....',
      '....KKSSCCCCSSKK....',
      '....KKSCKCKCSSKK....',
      '.....KSSSSSSSSK.....',
      '....EEEEEEEEEEEE....',
      '...EEESSSSSSSSEEE...',
      '..EEESSSSSSSSSSEEE..',
      '..SSSSSSSSSSSSSSSS..',
      '..SSSSSSSSSSSSSSSS..',
      '..SSSSSEEEEEESSSSS..',
      '..SSSSSEEEEEESSSSS..',
      '...SSSSSSSSSSSSSS...',
      '...SSSSSSSSSSSSSS...',
      '...SSSSSSSSSSSSSS...',
      '....SSSSSSSSSSSS....',
      '.....KK......KK.....',
      '...KKKK......KKKK...',
      '...KKKK......KKKK...',
      '..KKKKK......KKKKK..',
      '..KKKKK......KKKKK..',
      '....................',
    ],
  },
  frame: createFrame(),
};
