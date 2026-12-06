// Sunday 6 December 2026 world-news front page, drawn procedurally.
// Node 22, standard library only. Writes a deterministic 1024x1024 PNG.

import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 3);

type Col = [number, number, number];
const PAPER: Col = [247, 242, 230];
const INK: Col = [18, 18, 20];
const WHITE: Col = [255, 255, 255];
const RED: Col = [178, 34, 24];
const NAVY: Col = [23, 54, 93];
const TEAL: Col = [0, 105, 110];
const AMBER: Col = [190, 110, 10];
const GREEN: Col = [35, 110, 60];
const PURPLE: Col = [92, 55, 130];
const GREY: Col = [90, 90, 96];
const SKY: Col = [205, 225, 240];
const SEA: Col = [30, 95, 150];
const FLAME: Col = [240, 120, 20];
const FLAME2: Col = [250, 185, 40];

function set(x: number, y: number, c: Col): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: Col): void {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) set(xx, yy, c);
}
function frame(x: number, y: number, w: number, h: number, t: number, c: Col): void {
  rect(x, y, w, t, c); rect(x, y + h - t, w, t, c);
  rect(x, y, t, h, c); rect(x + w - t, y, t, h, c);
}
function disc(cx: number, cy: number, r: number, c: Col): void {
  for (let y = cy - r; y <= cy + r; y++)
    for (let x = cx - r; x <= cx + r; x++)
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) set(x, y, c);
}
function ring(cx: number, cy: number, r: number, t: number, c: Col): void {
  for (let y = cy - r; y <= cy + r; y++)
    for (let x = cx - r; x <= cx + r; x++) {
      const d = (x - cx) * (x - cx) + (y - cy) * (y - cy);
      if (d <= r * r && d >= (r - t) * (r - t)) set(x, y, c);
    }
}
function tri(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, c: Col): void {
  const minX = Math.min(x1, x2, x3), maxX = Math.max(x1, x2, x3);
  const minY = Math.min(y1, y2, y3), maxY = Math.max(y1, y2, y3);
  const den = (y2 - y3) * (x1 - x3) + (x3 - x2) * (y1 - y3);
  if (den === 0) return;
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) {
      const a = ((y2 - y3) * (x - x3) + (x3 - x2) * (y - y3)) / den;
      const b = ((y3 - y1) * (x - x3) + (x1 - x3) * (y - y3)) / den;
      const g = 1 - a - b;
      if (a >= 0 && b >= 0 && g >= 0) set(x, y, c);
    }
}
function line(x1: number, y1: number, x2: number, y2: number, t: number, c: Col): void {
  const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x1 + (x2 - x1) * i / steps);
    const y = Math.round(y1 + (y2 - y1) * i / steps);
    rect(x - (t >> 1), y - (t >> 1), t, t, c);
  }
}

// 5x7 bitmap glyphs, drawn in code. Uppercase set only; text is uppercased.
const FONT: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '.#.#.', '..#..', '..#..', '..#..', '.#.#.', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#..##', '#.#.#', '##..#', '#...#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '#####'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['#####', '...#.', '..#..', '...#.', '....#', '#...#', '.###.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '..#..', '..#..', '..#..'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  ',': ['.....', '.....', '.....', '.....', '.##..', '.##..', '.#...'],
  ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
  ';': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.#...'],
  "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '/': ['....#', '...#.', '...#.', '..#..', '.#...', '.#...', '#....'],
  '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
  ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
  '%': ['##..#', '##.#.', '....#', '...#.', '..#..', '.#...', '#..##'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '&': ['.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
};

function textW(s: string, scale: number): number {
  return s.length === 0 ? 0 : s.length * 6 * scale - scale;
}
function drawText(x: number, y: number, s: string, scale: number, c: Col): void {
  let cx = x;
  for (const ch of s.toUpperCase()) {
    const g = FONT[ch] ?? FONT[' '];
    for (let r = 0; r < 7; r++)
      for (let col = 0; col < 5; col++)
        if (g[r][col] === '#') rect(cx + col * scale, y + r * scale, scale, scale, c);
    cx += 6 * scale;
  }
}
function drawCentered(cx: number, y: number, s: string, scale: number, c: Col): void {
  drawText(cx - Math.floor(textW(s, scale) / 2), y, s, scale, c);
}
function wrap(s: string, scale: number, maxW: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur === '' ? w : cur + ' ' + w;
    if (textW(next, scale) <= maxW || cur === '') cur = next;
    else { lines.push(cur); cur = w; }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}
function drawWrapped(x: number, y: number, s: string, scale: number, maxW: number, c: Col, gap: number): number {
  const lines = wrap(s, scale, maxW);
  lines.forEach((ln, i) => drawText(x, y + i * (7 * scale + gap), ln, scale, c));
  return y + lines.length * (7 * scale + gap);
}

// --- page ---
rect(0, 0, W, H, PAPER);
rect(0, 0, W, 10, INK);
rect(0, H - 10, W, 10, INK);

// masthead
drawCentered(512, 22, 'WORLD NEWS', 11, INK);
rect(40, 108, 944, 5, INK);
drawCentered(512, 122, 'SUNDAY 6 DECEMBER 2026', 5, RED);
rect(40, 166, 944, 3, INK);
drawCentered(512, 176, 'THE DAY IN ONE PAGE - SOURCES ON EVERY STORY', 2, GREY);

// lead story
const leadX = 40, leadY = 198, leadW = 944, leadH = 244;
rect(leadX, leadY, leadW, leadH, WHITE);
frame(leadX, leadY, leadW, leadH, 4, INK);
rect(leadX, leadY, leadW, 34, RED);
drawText(leadX + 18, leadY + 7, 'LEAD - MIDDLE EAST / ENERGY', 3, WHITE);

// tanker illustration, right of lead
const ix = leadX + 640, iy = leadY + 52;
rect(ix, iy, 286, 150, SKY);
rect(ix, iy + 104, 286, 46, SEA);
for (let i = 0; i < 5; i++) line(ix + 10 + i * 56, iy + 120, ix + 40 + i * 56, iy + 120, 4, WHITE);
// hull and tanks
tri(ix + 30, iy + 104, ix + 256, iy + 104, ix + 230, iy + 126, INK);
rect(ix + 42, iy + 96, 202, 10, INK);
rect(ix + 60, iy + 78, 150, 18, NAVY);
rect(ix + 216, iy + 58, 26, 38, GREY);
rect(ix + 222, iy + 48, 14, 12, INK);
// flames
tri(ix + 80, iy + 78, ix + 104, iy + 20, ix + 126, iy + 78, FLAME);
tri(ix + 92, iy + 78, ix + 104, iy + 42, ix + 116, iy + 78, FLAME2);
tri(ix + 130, iy + 78, ix + 154, iy + 28, ix + 176, iy + 78, FLAME);
tri(ix + 142, iy + 78, ix + 154, iy + 50, ix + 166, iy + 78, FLAME2);
disc(ix + 70, iy + 30, 10, GREY);
disc(ix + 170, iy + 22, 12, GREY);
frame(ix, iy, 286, 150, 3, INK);
drawCentered(ix + 143, iy + 160, 'HORMUZ STRAIT', 2, INK);

drawText(leadX + 20, leadY + 50, 'FIVE TANKERS', 7, INK);
drawText(leadX + 20, leadY + 104, 'BURN IN HORMUZ', 7, INK);
drawWrapped(leadX + 20, leadY + 162,
  'EXPLOSIONS IN THE STRAIT, IRAN SAYS. ATTACKS OFF UAE.',
  3, 600, INK, 6);
rect(leadX + 20, leadY + 216, 600, 2, GREY);
drawText(leadX + 20, leadY + 224, 'AL JAZEERA - 6 DECEMBER 2026', 2, RED);

// story cards: 2 columns x 3 rows
type Card = { kick: string; head: string[]; sum: string; src: string; col: Col; icon: string };
const cards: Card[] = [
  { kick: 'UNITED STATES / JUSTICE', head: ['FORT HOOD KILLER', 'EXECUTED'], sum: 'FIRST US MILITARY EXECUTION SINCE 1961.', src: 'BBC NEWS - 6 DECEMBER 2026', col: NAVY, icon: 'star' },
  { kick: 'PAKISTAN / MINING', head: ['MINE ATTACK', 'KILLS EIGHT'], sum: 'REKO DIQ: 3 FOREIGNERS, 5 PAKISTANIS DEAD.', src: 'BBC NEWS - 6 DECEMBER 2026', col: AMBER, icon: 'mount' },
  { kick: 'CYPRUS / ELECTION', head: ['TURKISH CYPRIOTS', 'VOTE TODAY'], sum: '227,642 VOTERS PICK 50 LAWMAKERS.', src: 'ELECTION BOARD: VOTE 6 DEC 2026', col: TEAL, icon: 'ballot' },
  { kick: 'GAMBIA / VOTE COUNT', head: ['GAMBIA RESULT', 'DUE SUNDAY'], sum: 'BARROW SEEKS THIRD TERM. RESULT SUNDAY NIGHT.', src: 'REUTERS: RESULT DUE 6 DEC 2026', col: GREEN, icon: 'count' },
  { kick: 'GREECE / CYBER', head: ['GREECE TAX SITE', 'HIT BY HACK'], sum: 'TAX PORTAL OFFLINE IN CYBER-ATTACK.', src: 'BBC NEWS - 6 DECEMBER 2026', col: PURPLE, icon: 'shield' },
  { kick: 'SPORT / FORMULA 1', head: ['F1 SEASON ENDS', 'IN ABU DHABI'], sum: 'HADJAR ON POLE FOR 58-LAP FINALE.', src: 'FORMULA 1 - 6 DECEMBER 2026', col: RED, icon: 'flag' },
];

function icon(kind: string, x: number, y: number, c: Col): void {
  if (kind === 'star') {
    ring(x + 22, y + 22, 21, 4, c);
    tri(x + 22, y + 6, x + 30, y + 34, x + 14, y + 34, c);
    tri(x + 22, y + 38, x + 30, y + 12, x + 14, y + 12, c);
  } else if (kind === 'mount') {
    tri(x + 2, y + 40, x + 22, y + 6, x + 42, y + 40, c);
    tri(x + 16, y + 18, x + 22, y + 6, x + 28, y + 18, WHITE);
  } else if (kind === 'ballot') {
    rect(x + 6, y + 18, 32, 22, c);
    rect(x + 14, y + 4, 16, 14, WHITE);
    frame(x + 14, y + 4, 16, 14, 3, c);
    rect(x + 12, y + 25, 20, 4, WHITE);
  } else if (kind === 'count') {
    rect(x + 4, y + 26, 8, 14, c);
    rect(x + 16, y + 16, 8, 24, c);
    rect(x + 28, y + 8, 8, 32, c);
    rect(x + 2, y + 40, 40, 3, c);
  } else if (kind === 'shield') {
    tri(x + 22, y + 42, x + 4, y + 12, x + 40, y + 12, c);
    rect(x + 4, y + 4, 36, 10, c);
    disc(x + 22, y + 20, 6, WHITE);
  } else {
    rect(x + 6, y + 4, 4, 38, c);
    for (let r = 0; r < 3; r++)
      for (let col = 0; col < 4; col++)
        if ((r + col) % 2 === 0) rect(x + 10 + col * 8, y + 4 + r * 8, 8, 8, c);
    frame(x + 10, y + 4, 32, 24, 2, c);
  }
}

const gx = 40, gy = 452, gw = 464, gh = 170, gap = 8;
cards.forEach((card, i) => {
  const x = gx + (i % 2) * (gw + gap);
  const y = gy + Math.floor(i / 2) * (gh + gap);
  rect(x, y, gw, gh, WHITE);
  frame(x, y, gw, gh, 3, INK);
  rect(x, y, gw, 26, card.col);
  drawText(x + 12, y + 5, card.kick, 2, WHITE);
  icon(card.icon, x + gw - 56, y + 32, card.col);
  card.head.forEach((ln, j) => drawText(x + 14, y + 32 + j * 31, ln, 4, INK));
  drawWrapped(x + 14, y + 96, card.sum, 3, gw - 28, INK, 5);
  rect(x + 14, y + gh - 24, gw - 28, 2, GREY);
  drawText(x + 14, y + gh - 18, card.src, 2, card.col);
});

// footer
drawCentered(512, 988, 'EVERY STORY ABOVE WAS REPORTED FOR 6 DECEMBER 2026', 2, GREY);

// --- PNG encode ---
function crc32(buf: Uint8Array): number {
  let table = (crc32 as unknown as { t?: Uint32Array }).t;
  if (!table) {
    table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    (crc32 as unknown as { t?: Uint32Array }).t = table;
  }
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) crc = table[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), Buffer.from(data)]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}
const raw = Buffer.alloc(H * (1 + W * 3));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 3)] = 0;
  Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', new Uint8Array(0)),
]);

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'entry.png'), png);
console.log(`entry.png ${png.length} bytes ${W}x${H}`);
// Small habits, kept daily, finish the work quietly.
