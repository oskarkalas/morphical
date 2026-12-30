// Reads back the codes of the QR encoder (MED-06, packages/*/src/behaviors/qr.ts) with a small decoder of its own:
// npm run test:qr. The decoder works from the drawn squares only and checks every block's check codewords.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './generate/lib.mjs';

const file = (target) => path.join(ROOT, 'packages', target, 'src/behaviors/qr.ts');
const { encodeQr, qrPath, QR_MARGIN } = await import(file('react'));

const LEVELS = ['low', 'medium', 'quartile', 'high'];
const FORMAT_LEVEL = { 1: 'low', 0: 'medium', 3: 'quartile', 2: 'high' };

// GF(256) tables, independent of the multiplication in the encoder.
const EXP = []; const LOG = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
const evaluate = (codewords, power) => codewords.reduce((sum, c) => (sum ? EXP[(LOG[sum] + power) % 255] : 0) ^ c, 0);

// Hamming weight of remainder: a valid BCH word divides by its polynomial.
const divides = (word, poly, degree) => { for (let i = 31; i >= degree; i--) if ((word >>> i) & 1) word ^= poly << (i - degree); return word === 0; };

function decode({ modules: m, size }, blocksOf) {
  const version = (size - 17) / 4;
  const bit = (x, y) => (m[y][x] ? 1 : 0);
  // both copies of the format must agree
  const a = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
  const b = [...Array.from({ length: 8 }, (_, i) => [size - 1 - i, 8]), ...Array.from({ length: 7 }, (_, i) => [8, size - 7 + i])];
  const read = (cells) => cells.reduce((n, [x, y], i) => n | (bit(x, y) << i), 0) ^ 0x5412;
  assert.equal(read(a), read(b), 'both formats agree');
  assert.ok(divides(read(a), 0x537, 10), 'format is a valid BCH word');
  const level = FORMAT_LEVEL[read(a) >>> 13];
  const mask = (read(a) >>> 10) & 7;
  if (version >= 7) {
    let v = 0;
    for (let i = 0; i < 18; i++) v |= bit(size - 11 + (i % 3), Math.floor(i / 3)) << i;
    assert.equal(v >>> 12, version);
    assert.ok(divides(v, 0x1f25, 12), 'version is a valid BCH word');
  }
  // the function patterns, found from the version alone
  const isFixed = (x, y) => {
    if (x === 6 || y === 6) return true;
    if ((x < 9 && y < 9) || (x >= size - 8 && y < 9) || (x < 9 && y >= size - 8)) return true;
    if (version >= 7 && ((x >= size - 11 && y < 6) || (y >= size - 11 && x < 6))) return true;
    return aligned(x, y);
  };
  const centers = ALIGNMENT[version - 1];
  const aligned = (x, y) => centers.some((cx) => centers.some((cy) => {
    const corner = (cx === 6 && cy === 6) || (cx === 6 && cy === centers.at(-1)) || (cy === 6 && cx === centers.at(-1));
    return !corner && Math.abs(x - cx) <= 2 && Math.abs(y - cy) <= 2;
  }));
  const MASK = [(i, j) => (i + j) % 2, (i) => i % 2, (_, j) => j % 3, (i, j) => (i + j) % 3, (i, j) => (Math.floor(i / 2) + Math.floor(j / 3)) % 2,
    (i, j) => ((i * j) % 2) + ((i * j) % 3), (i, j) => (((i * j) % 2) + ((i * j) % 3)) % 2, (i, j) => (((i + j) % 2) + ((i * j) % 3)) % 2][mask];
  const bits = [];
  let up = true;
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right--;
    for (let k = 0; k < size; k++) {
      const y = up ? size - 1 - k : k;
      for (const x of [right, right - 1]) if (!isFixed(x, y)) bits.push(bit(x, y) ^ (MASK(y, x) === 0 ? 1 : 0));
    }
    up = !up;
  }
  const codewords = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) codewords.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  const { check, count } = blocksOf(version, level);
  const long = codewords.length % count;
  const shortData = Math.floor(codewords.length / count) - check;
  const blocks = Array.from({ length: count }, () => []);
  let at = 0;
  for (let i = 0; i <= shortData; i++) for (let k = 0; k < count; k++) if (i < shortData || k >= count - long) blocks[k].push(codewords[at++]);
  const data = blocks.flat();
  for (let i = 0; i < check; i++) for (let k = 0; k < count; k++) blocks[k].push(codewords[at++]);
  assert.equal(at, codewords.length);
  for (const block of blocks) for (let p = 0; p < check; p++) assert.equal(evaluate(block, p), 0, 'check codewords');
  const stream = data.map((c) => c.toString(2).padStart(8, '0')).join('');
  assert.equal(stream.slice(0, 4), '0100', 'byte mode');
  const lengthBits = version < 10 ? 8 : 16;
  const length = parseInt(stream.slice(4, 4 + lengthBits), 2);
  const bytes = Uint8Array.from({ length }, (_, i) => parseInt(stream.slice(4 + lengthBits + i * 8, 12 + lengthBits + i * 8), 2));
  return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), level, version };
}

// Table E.1 of the standard.
const ALIGNMENT = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58],
  [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70], [6, 26, 50, 74], [6, 30, 54, 78], [6, 30, 56, 82], [6, 30, 58, 86], [6, 34, 62, 90],
  [6, 28, 50, 72, 94], [6, 26, 50, 74, 98], [6, 30, 54, 78, 102], [6, 28, 54, 80, 106], [6, 32, 58, 84, 110], [6, 30, 58, 86, 114],
  [6, 34, 62, 90, 118], [6, 26, 50, 74, 98, 122], [6, 30, 54, 78, 102, 126], [6, 26, 52, 78, 104, 130], [6, 30, 56, 82, 108, 134],
  [6, 34, 60, 86, 112, 138], [6, 30, 58, 86, 114, 142], [6, 34, 62, 90, 118, 146], [6, 30, 54, 78, 102, 126, 150],
  [6, 24, 50, 76, 102, 128, 154], [6, 28, 54, 80, 106, 132, 158], [6, 32, 58, 84, 110, 136, 162], [6, 26, 54, 82, 110, 138, 166],
  [6, 30, 58, 86, 114, 142, 170]];

// Bytes that fit by the standard (table 7, byte mode), by level, versions 1, 2, 5, 10, 20, 30 and 40.
const CAPACITY = {
  low: { 1: 17, 2: 32, 5: 106, 10: 271, 20: 858, 30: 1732, 40: 2953 },
  medium: { 1: 14, 2: 26, 5: 84, 10: 213, 20: 666, 30: 1370, 40: 2331 },
  quartile: { 1: 11, 2: 20, 5: 60, 10: 151, 20: 482, 30: 982, 40: 1663 },
  high: { 1: 7, 2: 14, 5: 44, 10: 119, 20: 382, 30: 742, 40: 1273 },
};

// The block structure is read from the source: a wrong table fails the check codewords or the capacity above.
const source = fs.readFileSync(file('react'), 'utf8');
const table = (name) => {
  const part = source.slice(source.indexOf(`const ${name}`));
  return Object.fromEntries(LEVELS.map((l) => [l, JSON.parse(part.match(new RegExp(`${l}: (\\[[^\\]]*\\])`))[1])]));
};
const CHECK = table('CHECK_PER_BLOCK');
const COUNT = table('BLOCKS');
const blocksOf = (version, level) => ({ check: CHECK[level][version - 1], count: COUNT[level][version - 1] });

test('the encoder is the same file in the three packages', () => {
  const body = (target) => fs.readFileSync(file(target), 'utf8').split('\n').slice(1).join('\n');
  assert.equal(body('angular'), body('react'));
  assert.equal(body('react-native'), body('react'));
});

test('codes of every level are read back', () => {
  for (const level of LEVELS) {
    for (const text of ['a', 'https://morphical.io', 'WIFI:T:WPA;S:Office;P:correct horse;;', 'Příliš žluťoučký kůň 🐎 漢字', 'x'.repeat(1000)]) {
      const read = decode(encodeQr(text, level), blocksOf);
      assert.equal(read.text, text);
      assert.equal(read.level, level);
    }
  }
});

test('every version holds what the standard says and is the smallest that fits', () => {
  for (const level of LEVELS) {
    for (const [version, bytes] of Object.entries(CAPACITY[level])) {
      const full = decode(encodeQr('m'.repeat(bytes), level), blocksOf);
      assert.equal(full.version, Number(version), `${level} ${bytes} bytes`);
      assert.equal(full.text.length, bytes);
      const next = encodeQr('m'.repeat(bytes + 1), level);
      assert.equal(next?.version ?? null, Number(version) === 40 ? null : Number(version) + 1);
    }
  }
});

test('nothing for an empty text, never an exception', () => {
  assert.equal(encodeQr('', 'low'), null);
  assert.equal(encodeQr('x'.repeat(5000), 'low'), null);
  assert.equal(decode(encodeQr('a\ud800b', 'low'), blocksOf).text, 'a\ufffdb');
});

test('the path draws exactly the dark squares inside the margin', () => {
  const code = encodeQr('https://morphical.io');
  const drawn = Array.from({ length: code.size }, () => new Array(code.size).fill(false));
  for (const [, x, y, n] of qrPath(code).matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) {
    for (let i = 0; i < Number(n); i++) drawn[y - QR_MARGIN][x - QR_MARGIN + i] = true;
  }
  assert.deepEqual(drawn, code.modules);
});
