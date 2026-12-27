const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { PNG } = require('pngjs');
const jsQR = require('jsqr');
const ZX = require('@zxing/library');
const expected = 'https://example.org/?q=abcdefghi';

for (const size of [29, 28]) {
  const file = 'logo-' + size + '.png';
  const { data, width, height } = PNG.sync.read(fs.readFileSync(path.join(__dirname, file)));
  assert.equal(width, 256);
  assert.equal(height, 256);
  const pixels = new Uint8ClampedArray(data);
  const js = jsQR(pixels, width, height, { inversionAttempts: 'dontInvert' })?.data === expected;
  // Match qr-kit v3.0.0 tests/interop/logos.mjs. Use green as the luminance input.
  const gray = new Uint8ClampedArray(width * height);
  for (let i = 0; i < gray.length; i++) gray[i] = pixels[i * 4 + 1];
  const source = new ZX.RGBLuminanceSource(gray, width, height);
  const bitmap = new ZX.BinaryBitmap(new ZX.HybridBinarizer(source));
  let zx = false;
  try {
    zx = new ZX.QRCodeReader().decode(bitmap).getText() === expected;
  } catch (err) {
    console.log(file, err.constructor.name);
  }
  console.log(file, { jsQR: js, ZXing: zx });
  assert.equal(js, true);
  assert.equal(zx, size === 28);
}
