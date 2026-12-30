const { test, expect } = require('@playwright/test');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const { readFileSync, statSync } = require('node:fs');
const { buildSync } = require('esbuild');
const href = pathToFileURL(resolve('playground/index.html')).href;
const api = buildSync({
  stdin: {
    contents: "import * as lib from 'qr-kit/browser';window.lib=lib",
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
}).outputFiles[0].text;

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (error) => {
    throw error;
  });
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) throw Error('Unexpected network request: ' + r.url());
  });
  await page.goto(href);
  await expect(page.locator('#download')).toBeEnabled();
});
for (const [ecc, capacity] of Object.entries({ L: 367, M: 287, Q: 203, H: 155 })) {
  test('verify downloaded files at ECC ' + ecc, async ({ page }, info) => {
    await page.selectOption('#ecc', ecc);
    await page.fill('#value', 'https://example.org/qr-kit/' + ecc);
    await expect(page.locator('#length')).toContainText('/ ' + capacity + ' B');
    await expect(page.locator('#meta')).toContainText('ECC ' + ecc);
    await expect(page.locator('#download')).toBeEnabled();
    for (const fmt of ['SVG', 'PNG', 'JPEG', 'PDF']) {
      await page.selectOption('#format', fmt);
      await expect(page.locator('#exportStatus')).toBeEmpty();
      if (fmt === 'PDF' && ecc === 'Q') await page.fill('#pdfX', '0.0000001');
      const event = page.waitForEvent('download');
      await page.click('#download');
      const download = await event;
      const file = resolve('dist', info.project.name, ecc + '.' + fmt.toLowerCase());
      await download.saveAs(file);
      await expect(page.locator('#exportStatus')).toHaveText(
        fmt + ' verified · jsQR matched · ' + statSync(file).size + ' B',
      );
      if (fmt === 'PDF' && ecc === 'Q')
        expect(readFileSync(file).toString('latin1')).toContain('220 0 0 220 0 310.945 cm /ImQR');
    }
    if (ecc === 'H' || ecc === 'Q') {
      await page.fill('#value', 'x'.repeat(capacity + 1));
      await expect(page.locator('#download')).toBeDisabled();
      await expect(page.locator('#savePdf')).toBeDisabled();
      await expect(page.locator('#qr')).toBeHidden();
    }
  });
}
test('file size fits beside both readers and clears on edit and reset', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.click('#styles [data-style=Logo]');
  await page.check('#dual');
  await page.selectOption('#format', 'PNG');
  const status = page.locator('#exportStatus');
  for (const reset of [false, true]) {
    const event = page.waitForEvent('download');
    await page.click('#download');
    await event;
    await expect(status).toBeVisible();
    await expect(status).toHaveText(/^PNG verified · jsQR \+ ZXing matched · \d+\sB$/);
    expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(320);
    if (reset) await page.click('#reset');
    else await page.fill('#value', 'second QR');
    await expect(status).toBeEmpty();
  }
});
test('valid PNG with a different payload is blocked and a retry succeeds', async ({ page }) => {
  const downloads = [];
  page.on('download', (d) => downloads.push(d));
  await page.evaluate(async () => {
    const img = document.querySelector('#qr');
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    canvas.getContext('2d').drawImage(img, 0, 0, 512, 512);
    const wrong = await new Promise((r) => canvas.toBlob(r));
    const original = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (callback) {
      HTMLCanvasElement.prototype.toBlob = original;
      callback(wrong);
    };
  });
  await page.fill('#value', 'fresh payload');
  await page.selectOption('#format', 'PNG');
  await page.click('#download');
  await expect(page.locator('#exportStatus')).toContainText('PNG verification failed');
  expect(downloads).toHaveLength(0);
  await page.click('#download');
  await expect(page.locator('#exportStatus')).toContainText('PNG verified');
  await expect.poll(() => downloads.length).toBe(1);
});
test('unreadable print size blocks download, corrected size allows it', async ({ page }) => {
  const downloads = [];
  page.on('download', (d) => downloads.push(d));
  await page.selectOption('#format', 'PDF');
  await page.fill('#pdfSize', '5');
  await page.click('#savePdf');
  await expect(page.locator('#exportStatus')).toContainText('PDF verification failed');
  await expect(page.locator('#exportStatus')).not.toContainText(/\d+\sB/);
  expect(downloads).toHaveLength(0);
  await page.fill('#pdfSize', '230');
  await page.click('#savePdf');
  await expect(page.locator('#exportStatus')).toContainText('PDF verified');
  await expect.poll(() => downloads.length).toBe(1);
  await page.fill('#pdfSize', '200');
  await expect(page.locator('#exportStatus')).toBeEmpty();
});
test('opening layout during delayed export does not unlock downloads or send stale data', async ({
  page,
}) => {
  let downloads = 0;
  page.on('download', () => downloads++);
  await page.selectOption('#format', 'PNG');
  await page.evaluate(() => {
    const original = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (...args) {
      window.finish = () => original.apply(this, args);
    };
  });
  await page.click('#download');
  await page.waitForFunction(() => !!window.finish);
  await page.click('#pdfToggle');
  await expect(page.locator('#savePdf')).toBeDisabled();
  await expect(page.locator('#download')).toBeDisabled();
  await page.fill('#value', 'new QR');
  await page.evaluate(() => window.finish());
  await expect(page.locator('#download')).toBeEnabled();
  expect(downloads).toBe(0);
  await expect(page.locator('#exportStatus')).toBeHidden();
});
test('browser API rejects invalid graphics and lost PDF assets, handles non-ASCII captions', async ({
  page,
}) => {
  await page.addScriptTag({ content: api });
  const result = await page.evaluate(async () => {
    const svgEl = new DOMParser().parseFromString(
      decodeURIComponent(document.querySelector('#qr').src.split(',')[1]),
      'image/svg+xml',
    ).documentElement;
    const bg = document.createElement('canvas');
    bg.width = bg.height = 256;
    bg.getContext('2d').fillRect(0, 0, 256, 256);
    const templateSrc = bg.toDataURL();
    const failure = async (fn) => {
      try {
        await fn();
        return 'unexpected success';
      } catch (e) {
        return e?.name || 'load failed';
      }
    };
    const invalid = await Promise.all([
      failure(() => lib.svgToPngDataURL(svgEl, 0)),
      failure(() =>
        lib.buildQrCompositeBlob({ svgEl, templateSrc, qr: { x: 256, y: 256, size: 100 } }),
      ),
      failure(() =>
        lib.buildQrCompositeBlob({ svgEl, templateSrc, qr: { x: 10, y: 10, size: 0 } }),
      ),
      failure(() => lib.buildQrCompositeBlob({ svgEl, templateSrc, scale: 0 })),
      failure(() =>
        lib.buildQrPdfBytes({ svgEl, images: [{ src: 'data:image/png;base64,AA==' }] }),
      ),
      failure(() =>
        lib.buildQrPdfBytes({
          svgEl,
          title: '',
          page: { width: 180, height: 180 },
          qr: { x: 0, y: 0, size: 180 },
          images: [{ src: templateSrc }],
        }),
      ),
      failure(() =>
        lib.downloadQrPng(svgEl, { verification: { value: 'expected', decode: () => [0] } }),
      ),
      failure(() =>
        lib.downloadQrJpeg({ value: 'x', verification: { value: 'x', decode: () => null } }),
      ),
      failure(() =>
        lib.downloadQrPdf({ svgEl, verification: { value: 'expected', decode: () => [0] } }),
      ),
    ]);
    const bytes = await lib.buildQrPdfBytes({
      svgEl,
      title: '',
      images: [{ src: templateSrc, caption: 'Тест' }],
    });
    const pdf = new TextDecoder().decode(bytes);
    return { invalid, caption: pdf.includes('cm /Text'), image: pdf.includes('cm /Im0') };
  });
  expect(result.invalid.slice(0, 4)).toEqual(Array(4).fill('RangeError'));
  expect(result.invalid[4]).toBe('Error');
  expect(result.invalid.slice(5)).toEqual([
    'RangeError',
    'QrExportError',
    'QrExportError',
    'TypeError',
  ]);
  expect(result.caption && result.image).toBe(true);
});
