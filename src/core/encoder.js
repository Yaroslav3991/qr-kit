import { rsCompute } from './reed-solomon.js';
import { pickVersion, ccBitsByte, remainderBits, QrInputTooLongError } from './capacity.js';
import { maskMatrix } from './masks.js';
export { QrInputTooLongError, qrCapacity } from './capacity.js';

export function makeQr(text, opts = {}) {
  const { eccLevel = 'M', maxVersion = 6 } = opts;
  if (typeof text !== 'string') throw new TypeError('QR content must be a string');
  const bytes = new TextEncoder().encode(text);
  const spec = pickVersion(bytes.length, eccLevel, maxVersion);
  const { version, size, dataCodewords, ecPerBlock, blocks } = spec;

  // --- Build bit stream ---
  const bits = [];
  const ccb = ccBitsByte(version);
  pushBits(bits, 0x4, 4);
  pushBits(bits, bytes.length, ccb);
  for (const b of bytes) pushBits(bits, b, 8);

  const maxDataBits = dataCodewords * 8;
  const remain = maxDataBits - bits.length;
  if (remain < 0) {
    throw new QrInputTooLongError(
      bytes.length,
      Math.floor((maxDataBits - 4 - ccb) / 8),
      maxVersion,
      eccLevel,
    );
  }
  pushBits(bits, 0, Math.min(4, Math.max(remain, 0)));
  while (bits.length % 8 !== 0) pushBits(bits, 0, 1);

  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(bitSliceToByte(bits, i));
  const pad = [0xec, 0x11];
  for (let i = 0; data.length < dataCodewords; i++) data.push(pad[i & 1]);

  // --- Split into blocks and compute RS ---
  const blocksArr = [];
  let p = 0;
  for (const g of blocks) {
    for (let k = 0; k < g.count; k++) {
      const chunk = data.slice(p, p + g.data);
      p += g.data;
      blocksArr.push({ data: chunk, ec: rsCompute(chunk, ecPerBlock) });
    }
  }

  // --- Interleave data and EC codewords ---
  const interleaved = [];
  const maxLen = Math.max(...blocksArr.map((b) => b.data.length));
  for (let i = 0; i < maxLen; i++) {
    for (const b of blocksArr) if (i < b.data.length) interleaved.push(b.data[i]);
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (const b of blocksArr) interleaved.push(b.ec[i]);
  }

  const finalBits = bytesToBits(interleaved);
  const rem = remainderBits(version);
  for (let i = 0; i < rem; i++) finalBits.push(0);

  // --- Place modules (flat Uint8Array, 0xFF = empty) ---
  const modules = new Uint8Array(size * size).fill(0xff);
  placeFunctionPatterns(modules, size, version);

  // --- Build function mask (based on placed function patterns) ---
  const functionMask = modules.map((cell) => (cell === 0xff ? 0 : 1));

  placeDataBits(modules, size, finalBits);

  const masked = maskMatrix(modules, size, functionMask, version, eccLevel);
  return { version, size, modules: masked, functionMask, eccLevel };
}

function moduleIndex({ size }, x, y) {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= size || y >= size)
    throw new RangeError('Module coordinates must be integers inside the QR matrix');
  return y * size + x;
}
export function getModule(model, x, y) {
  return model.modules[moduleIndex(model, x, y)];
}

export function isFunctionModule(model, x, y) {
  return model.functionMask[moduleIndex(model, x, y)] === 1;
}
// ---------- Matrix helpers ----------

function setMod(M, size, x, y, dark) {
  if (x >= 0 && x < size && y >= 0 && y < size) M[y * size + x] = dark ? 1 : 0;
}

function setReserve(M, size, x, y) {
  if (x >= 0 && x < size && y >= 0 && y < size && M[y * size + x] === 0xff) M[y * size + x] = 0;
}

function placeFinder(M, size, x, y) {
  for (let dy = 0; dy < 7; dy++) {
    for (let dx = 0; dx < 7; dx++) {
      const outer = dx === 0 || dx === 6 || dy === 0 || dy === 6;
      const inner = dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4;
      setMod(M, size, x + dx, y + dy, outer || inner);
    }
  }
  for (let i = -1; i <= 7; i++) {
    setReserve(M, size, x - 1, y + i);
    setReserve(M, size, x + 7, y + i);
    setReserve(M, size, x + i, y - 1);
    setReserve(M, size, x + i, y + 7);
  }
}

function placeAlignment(M, size, x, y) {
  for (let dy = 0; dy < 5; dy++) {
    for (let dx = 0; dx < 5; dx++) {
      const dark = dx === 0 || dx === 4 || dy === 0 || dy === 4 || (dx === 2 && dy === 2);
      setMod(M, size, x + dx, y + dy, dark);
    }
  }
}

const ALIGNMENT = {
  1: [],
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
  7: [6, 22, 38],
  8: [6, 24, 42],
  9: [6, 26, 46],
  10: [6, 28, 50],
  11: [6, 30, 54],
  12: [6, 32, 58],
};

function placeFunctionPatterns(M, size, version) {
  placeFinder(M, size, 0, 0);
  placeFinder(M, size, size - 7, 0);
  placeFinder(M, size, 0, size - 7);

  for (let i = 8; i < size - 8; i++) {
    setMod(M, size, 6, i, i % 2 === 0);
    setMod(M, size, i, 6, i % 2 === 0);
  }

  if (version >= 2) {
    const centers = ALIGNMENT[version] || [];
    for (const cy of centers) {
      for (const cx of centers) {
        if ((cx <= 8 && cy <= 8) || (cx >= size - 9 && cy <= 8) || (cx <= 8 && cy >= size - 9))
          continue;
        placeAlignment(M, size, cx - 2, cy - 2);
      }
    }
  }

  setMod(M, size, 8, 4 * version + 9, 1);

  // Reserve format areas
  for (let i = 0; i < 9; i++) {
    setReserve(M, size, 8, i);
    setReserve(M, size, i, 8);
  }
  for (let i = 0; i < 8; i++) {
    setReserve(M, size, 8, size - 1 - i);
    setReserve(M, size, size - 1 - i, 8);
  }

  if (version >= 7) {
    for (let y = 0; y < 6; y++) for (let x = 0; x < 3; x++) setReserve(M, size, size - 11 + x, y);
    for (let y = 0; y < 3; y++) for (let x = 0; x < 6; x++) setReserve(M, size, x, size - 11 + y);
  }
}

function placeDataBits(M, size, dataBits) {
  let bitIdx = 0;
  let upward = true;
  for (let x = size - 1; x > 0; x -= 2) {
    if (x === 6) x--;
    for (let yOff = 0; yOff < size; yOff++) {
      const y = upward ? size - 1 - yOff : yOff;
      for (let dx = 0; dx < 2; dx++) {
        const xx = x - dx;
        const i = y * size + xx;
        if (M[i] !== 0xff) continue;
        M[i] = bitIdx < dataBits.length ? (dataBits[bitIdx++] ? 1 : 0) : 0;
      }
    }
    upward = !upward;
  }
}
// ---------- Bit/byte utilities ----------

function pushBits(bits, val, len) {
  for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
}
function bitSliceToByte(bits, i) {
  let v = 0;
  for (let b = 0; b < 8; b++) v = (v << 1) | (bits[i + b] || 0);
  return v & 0xff;
}
function bytesToBits(arr) {
  const out = [];
  for (const b of arr) pushBits(out, b, 8);
  return out;
}
