export class QrInputTooLongError extends Error {
  constructor(byteLength, maxBytes, maxVersion, eccLevel) {
    super(
      `Input is ${byteLength} bytes but max for v1–${maxVersion} at EC level ${eccLevel} is ${maxBytes} bytes.`,
    );
    this.name = 'QrInputTooLongError';
    this.byteLength = byteLength;
    this.maxBytes = maxBytes;
    this.maxVersion = maxVersion;
    this.eccLevel = eccLevel;
  }
}
// QR byte-mode block layout. Each version has the same total codewords at all levels.
// Each pair specifies the number of blocks and parity codewords per block.
const TOTAL = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346, 404, 466];
const EC_TABLE = {
  L: [
    [1, 7],
    [1, 10],
    [1, 15],
    [1, 20],
    [1, 26],
    [2, 18],
    [2, 20],
    [2, 24],
    [2, 30],
    [4, 18],
    [4, 20],
    [4, 24],
  ],
  M: [
    [1, 10],
    [1, 16],
    [1, 26],
    [2, 18],
    [2, 24],
    [4, 16],
    [4, 18],
    [4, 22],
    [5, 22],
    [5, 26],
    [5, 30],
    [8, 22],
  ],
  Q: [
    [1, 13],
    [1, 22],
    [2, 18],
    [2, 26],
    [4, 18],
    [4, 24],
    [6, 18],
    [6, 22],
    [8, 20],
    [8, 24],
    [8, 28],
    [10, 26],
  ],
  H: [
    [1, 17],
    [1, 28],
    [2, 22],
    [4, 16],
    [4, 22],
    [4, 28],
    [5, 26],
    [6, 26],
    [8, 24],
    [8, 28],
    [11, 24],
    [11, 28],
  ],
};
function validateOptions(eccLevel, maxVersion) {
  if (typeof eccLevel !== 'string' || !Object.hasOwn(EC_TABLE, eccLevel))
    throw new RangeError('eccLevel must be L, M, Q or H');
  if (!Number.isInteger(maxVersion) || maxVersion < 1 || maxVersion > TOTAL.length)
    throw new RangeError('maxVersion must be an integer from 1 to 12');
}
function spec(version, eccLevel) {
  const [count, ecPerBlock] = EC_TABLE[eccLevel][version - 1];
  const dataCodewords = TOTAL[version - 1] - count * ecPerBlock;
  // Short blocks always precede any blocks with one additional data codeword.
  const longer = dataCodewords % count,
    data = Math.floor(dataCodewords / count);
  const blocks = [{ count: count - longer, data }];
  if (longer) blocks.push({ count: longer, data: data + 1 });
  const capacity = Math.floor((dataCodewords * 8 - 4 - ccBitsByte(version)) / 8);
  return { version, size: 17 + 4 * version, blocks, ecPerBlock, dataCodewords, capacity };
}

export function qrCapacity({ eccLevel = 'M', maxVersion = 6 } = {}) {
  validateOptions(eccLevel, maxVersion);
  return spec(maxVersion, eccLevel).capacity;
}

export function pickVersion(byteLen, eccLevel, maxVersion) {
  validateOptions(eccLevel, maxVersion);
  for (let version = 1; version <= maxVersion; version++) {
    const row = spec(version, eccLevel);
    if (byteLen <= row.capacity) return row;
  }
  throw new QrInputTooLongError(byteLen, spec(maxVersion, eccLevel).capacity, maxVersion, eccLevel);
}
export function ccBitsByte(version) {
  return version <= 9 ? 8 : 16;
}
export function remainderBits(version) {
  return version >= 2 && version <= 6 ? 7 : 0;
}
