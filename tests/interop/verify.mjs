import assert from 'node:assert/strict';
import { makeQr, QrInputTooLongError } from 'qr-kit/core';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const jsQR = require('jsqr');
const { BitMatrix } = require('@zxing/library');
const Decoder = require('@zxing/library/cjs/core/qrcode/decoder/Decoder').default;
const Parser = require('@zxing/library/cjs/core/qrcode/decoder/BitMatrixParser').default;
const Ref = require('qrcode');
const Version = require('qrcode/lib/core/version');
const Ecc = require('qrcode/lib/core/error-correction-level');
const Mode = require('qrcode/lib/core/mode');
const Mask = require('qrcode/lib/core/mask-pattern');
const capacity = (version, ecc) => Version.getCapacity(version, Ecc[ecc], Mode.BYTE);
function toZxing({ size, modules }) {
  const b = new BitMatrix(size);
  modules.forEach((m, i) => {
    if (m) b.set(i % size, Math.floor(i / size));
  });
  return b;
}
function scan({ size, modules }, scale = 6, margin = 4) {
  const width = (size + margin * 2) * scale;
  const pixels = new Uint8ClampedArray(width * width * 4).fill(255);
  for (let i = 0; i < modules.length; i++) {
    if (!modules[i]) continue;
    const y = (Math.floor(i / size) + margin) * scale;
    const x = ((i % size) + margin) * scale;
    for (let yy = y; yy < y + scale; yy++)
      for (let xx = x; xx < x + scale; xx++)
        pixels.fill(0, (yy * width + xx) * 4, (yy * width + xx) * 4 + 3);
  }
  return jsQR(pixels, width, width, { inversionAttempts: 'dontInvert' });
}
function reference(text, ecc, version, maskPattern) {
  return Ref.create([{ data: Buffer.from(text), mode: 'byte' }], {
    errorCorrectionLevel: ecc,
    version,
    maskPattern,
  }).modules;
}
function score(modules) {
  return (
    Mask.getPenaltyN1(modules) +
    Mask.getPenaltyN2(modules) +
    Mask.getPenaltyN3(modules) +
    Mask.getPenaltyN4(modules)
  );
}
const report = { cases: [], overflow: [], invalid: [], malformed: [] };
const levels = ['L', 'M', 'Q', 'H'];
const utf8 = [
  'Ярослав и QR',
  'Привет, мир! 🔬',
  '🚀',
  '漢字とカナ',
  'مرحبا',
  'Cafe\u0301',
  'a\0b',
  'https://пример.рф/заказ?ключ=🧪',
  'é',
  '0123456789',
  'a',
  'https://example.org',
];
function test(text, ecc, label, expected) {
  const qr = makeQr(text, { eccLevel: ecc, maxVersion: 12 });
  const { version } = qr;
  const mask = new Parser(toZxing(qr)).readFormatInformation().getDataMask();
  const ref = reference(text, ecc, version, mask);
  const scores = Array.from({ length: 8 }, (_, i) =>
    score(i === mask ? ref : reference(text, ecc, version, i)),
  );
  const xy = {
    label,
    ecc,
    length: Buffer.byteLength(text),
    version,
    expected,
    mask,
    matrix: Buffer.from(ref.data).equals(qr.modules),
    reserved: Buffer.from(ref.reservedBit).equals(qr.functionMask),
    score: scores[mask],
    bestScore: Math.min(...scores),
    bestMask: scores.indexOf(Math.min(...scores)),
  };
  try {
    const z = new Decoder().decodeBitMatrix(toZxing(qr));
    xy.zxing = z.getText() === text && z.getECLevel() === ecc;
    xy.zxingBytes = Buffer.concat(z.getByteSegments()).equals(Buffer.from(text));
    if (!xy.zxing) xy.zxingText = z.getText();
  } catch (error) {
    xy.zxing = false;
    xy.zxingError = String(error);
  }
  const j = scan(qr);
  xy.jsqr = j?.data === text && j?.version === version;
  xy.jsqrBytes = !!j && Buffer.from(j.binaryData).equals(Buffer.from(text));
  if (!xy.jsqr) {
    const fallback = reference(text, ecc, version, undefined);
    xy.jsqrRefAuto = scan({ size: fallback.size, modules: fallback.data })?.data === text;
    xy.jsqr8 = scan(qr, 8)?.data === text;
  }
  report.cases.push(xy);
}
for (const ecc of levels) {
  let prev = 0;
  for (let v = 1; v <= 12; v++) {
    const max = capacity(v, ecc);
    for (const n of [prev + 1, max - 1, max]) test('a'.repeat(n), ecc, 'boundary', v);
    try {
      makeQr('a'.repeat(max + 1), { eccLevel: ecc, maxVersion: v });
      report.overflow.push({ ecc, v, ok: false });
    } catch (e) {
      report.overflow.push({
        ecc,
        v,
        ok:
          e instanceof QrInputTooLongError &&
          e.maxBytes === max &&
          e.byteLength === max + 1 &&
          e.maxVersion === v,
      });
    }
    prev = max;
  }
  for (const text of utf8) {
    const v = Array.from({ length: 12 }, (_, i) => i + 1).find(
      (n) => capacity(n, ecc) >= Buffer.byteLength(text),
    );
    test(text, ecc, text, v);
  }
}
for (const opts of [
  { eccLevel: 'X' },
  { eccLevel: '__proto__' },
  { eccLevel: 'm' },
  { maxVersion: 0 },
  { maxVersion: 1.5 },
  { maxVersion: 13 },
]) {
  try {
    const q = makeQr('A', opts);
    report.invalid.push({ opts, version: q.version });
  } catch (e) {
    report.invalid.push({ opts, error: e.message });
  }
}
for (const text of ['\ud800A', '\ud800', '\udc00', 'A\ud800B']) {
  const qr = makeQr(text);
  const decoded = scan(qr);
  report.malformed.push({
    text,
    encoded: decoded?.binaryData,
    expected: Array.from(Buffer.from(text)),
    decoded: decoded?.data,
  });
}
// Independently cover every byte length, including all short/long block transitions.
let compared = 0;
const fixture = Array.from({ length: capacity(12, 'L') }, (_, i) =>
  String.fromCharCode(33 + ((i * 73 + Math.floor(i / 13)) % 94)),
).join('');
for (const ecc of levels) {
  let version = 1;
  for (let n = 1; n <= capacity(12, ecc); n++) {
    if (n > capacity(version, ecc)) version++;
    const text = fixture.slice(0, n);
    const qr = makeQr(text, { eccLevel: ecc, maxVersion: 12 });
    assert.equal(qr.version, version);
    const mask = new Parser(toZxing(qr)).readFormatInformation().getDataMask();
    const ref = reference(text, ecc, version, mask);
    assert(Buffer.from(ref.data).equals(qr.modules));
    assert(Buffer.from(ref.reservedBit).equals(qr.functionMask));
    compared++;
  }
}
assert.equal(compared, 1012);
const totals = { compared, n: report.cases.length };
for (const k of ['matrix', 'reserved', 'zxing', 'zxingBytes', 'jsqr', 'jsqrBytes'])
  totals[k] = report.cases.filter((c) => c[k]).length;
totals.version = report.cases.filter((c) => c.version === c.expected).length;
totals.lowerReferenceScoreAvailable = report.cases.filter((c) => c.score > c.bestScore).length;
totals.overflow = report.overflow.filter((c) => c.ok).length;
report.totals = totals;
console.log(totals);
console.log(
  'Unexpected results',
  report.cases.filter(
    (c) => !c.matrix || !c.reserved || !c.zxing || !c.jsqr || c.version !== c.expected,
  ),
);
assert(report.invalid.every((x) => x.error));
for (const probe of report.malformed) assert.deepEqual(probe.encoded, probe.expected);
if (
  ['matrix', 'reserved', 'zxing', 'jsqr', 'zxingBytes', 'jsqrBytes', 'version'].some(
    (k) => totals[k] !== totals.n,
  ) ||
  totals.n !== 192 ||
  totals.overflow !== 48
)
  process.exitCode = 1;
