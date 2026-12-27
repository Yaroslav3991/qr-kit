import assert from 'node:assert/strict';
import { makeQr, qrCapacity, fitQrLogo } from 'qr-kit';
import { createRequire } from 'node:module';
import { Resvg } from '@resvg/resvg-js';
import jsQR from 'jsqr';
const require = createRequire(import.meta.url);
const ZX = require('@zxing/library');
const raster = (svg) => new Resvg(svg, { font: { loadSystemFonts: false } }).render();
const render = (svg) => {
  const { width, height, pixels } = raster(svg);
  return { width, height, pixels };
};
// Give native image finalizers a turn between decode attempts.
const yieldForCleanup = () => new Promise((resolve) => setImmediate(resolve));
const logo =
  'data:image/png;base64,' +
  raster(
    '<svg width="100" height="100" xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100" rx="20" fill="#123074"/><path fill="white" d="M20 40h20V20h20v20H60v20H40V60H20z"/></svg>',
  )
    .asPng()
    .toString('base64');
function checkJs(image, text) {
  const pixels = new Uint8ClampedArray(image.pixels);
  return (
    jsQR(pixels, image.width, image.height, { inversionAttempts: 'dontInvert' })?.data === text
  );
}
function checkZxing(image, text) {
  const { width, height, pixels } = image;
  // Green channel matches the original v2 protocol. No scaling or recompression.
  const gray = new Uint8ClampedArray(width * height);
  for (let i = 0; i < gray.length; i++) gray[i] = pixels[4 * i + 1];
  const source = new ZX.RGBLuminanceSource(gray, width, height);
  const bitmap = new ZX.BinaryBitmap(new ZX.HybridBinarizer(source));
  try {
    return { zxing: new ZX.QRCodeReader().decode(bitmap).getText() === text };
  } catch (error) {
    return { zxing: false, zxingError: error.constructor.name };
  }
}
function countBlue(image) {
  const pixels = image.pixels;
  let blue = 0;
  for (let i = 2; i < pixels.length; i += 4) if (pixels[i] > pixels[i - 2] + 60) blue++;
  return blue;
}

const report = { cases: 0, refitted: 0, jsQR: 0, ZXing: 0, bothRequired: 0 };
for (const eccLevel of ['M', 'L', 'Q', 'H'])
  for (let maxVersion = 1; maxVersion <= 12; maxVersion++) {
    const text = ('https://example.org/?q=' + 'abcdefghijklmnopqrstuvwxyz'.repeat(15)).slice(
      0,
      qrCapacity({ eccLevel, maxVersion }),
    );
    const model = makeQr(text, { eccLevel, maxVersion });
    for (const size of [128, 256, 512]) {
      const result = await fitQrLogo(model, logo, {
        size,
        margin: 16,
        async verify(svg) {
          await yieldForCleanup();
          return checkJs(render(svg), text);
        },
      });
      const output = render(result.svg);
      assert.equal(output.width, size);
      assert.equal(output.height, size);
      assert(countBlue(output) > 0, 'Missing logo');
      assert(checkJs(output, text), 'Final SVG did not round-trip');
      report.jsQR++;
      if (checkZxing(output, text).zxing) {
        report.ZXing++;
        report.bothRequired++;
      } else {
        // A second attempt with both readers required can shrink or explicitly reject.
        const verify = async (svg) => {
          await yieldForCleanup();
          const img = render(svg);
          return checkJs(img, text) && checkZxing(img, text).zxing && countBlue(img) > 0;
        };
        try {
          const fit = await fitQrLogo(model, logo, { size, margin: 16, verify });
          assert(await verify(fit.svg));
          report.bothRequired++;
        } catch (e) {
          assert.equal(e.name, 'QrLogoFitError');
          console.log('Rejected by dual verification', { maxVersion, eccLevel, size });
        }
      }
      if (result.attempts > 1) report.refitted++;
      report.cases++;
    }
  }
console.log('Logo stress test (jsQR selects the size, ZXing cross-checks)', report);
assert.equal(report.cases, 144);
assert(report.refitted > 0);
assert(report.ZXing >= 129, 'ZXing cross-check regressed');

assert(report.bothRequired >= 138);
