const { test, expect } = require('@playwright/test');
const { readFileSync } = require('node:fs');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => {
    throw e;
  });
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) throw Error('Unexpected request');
  });
  await page.goto(pathToFileURL(resolve('playground/index.html')).href);
  await expect(page.locator('#download')).toBeEnabled();
});
test('Link Builder preserves query and fragment, keeps the full link and refuses oversize data', async ({
  page,
}) => {
  await page.click('#linkToggle');
  await page.fill('#baseUrl', 'https://example.org/news?lang=ru#offer');
  await page.fill('#payload', JSON.stringify({ id: 5, message: 'Код 📷'.repeat(15) }));
  await page.fill('#budget', '118');
  await expect(page.locator('#linkStatus')).toContainText('shortened');
  const compact = await page.textContent('#qrUrl');
  const full = await page.textContent('#fullUrl');
  const read = (link) =>
    JSON.parse(Buffer.from(new URL(link).searchParams.get('data'), 'base64').toString());
  expect(Buffer.byteLength(compact)).toBeLessThanOrEqual(118);
  expect(new URL(compact).searchParams.get('lang')).toBe('ru');
  expect(new URL(compact).hash).toBe('#offer');
  expect(read(compact).message.length).toBeLessThan(read(full).message.length);
  expect(read(full).message).toBe('Код 📷'.repeat(15));
  await page
    .locator('#linkPanel')
    .screenshot({ path: 'dist/' + test.info().project.name + '/link.png' });
  await page.selectOption('#strategy', 'error');
  await expect(page.locator('#useLink')).toBeDisabled();
  await expect(page.locator('#qrUrl')).toBeEmpty();
  await page.selectOption('#strategy', 'drop');
  await page.check('#removeProtocol');
  await expect(page.locator('#linkStatus')).toContainText('removed');
  expect(await page.textContent('#qrUrl')).toMatch(/^example.org/);
  await page.fill('#payload', '{');
  await expect(page.locator('#copyLink')).toBeDisabled();
  await expect(page.locator('#useLink')).toBeDisabled();
  await page.fill('#payload', '{"id":5}');
  await page.click('#useLink');
  await expect(page.locator('#value')).toHaveValue(/^example.org\/news\?lang=ru&data=.+#offer$/);
  await expect(page.locator('#download')).toBeEnabled();
  await page.click('#reset');
  await expect(page.locator('#budget')).toHaveValue('134');
});
test('PDF preview uses the same custom page, coordinates and labels as the PDF', async ({
  page,
}) => {
  await page.selectOption('#format', 'PDF');
  await expect(page.locator('#pdfPanel')).toBeVisible();
  await page.selectOption('#preset', 'Letter');
  await expect(page.locator('#pageW')).toHaveValue('612');
  await page.fill('#pageW', '420');
  await page.fill('#pageH', '600');
  await page.fill('#pdfSize', '200');
  await page.fill('#pdfX', '221');
  await expect(page.locator('#download')).toBeDisabled();
  await expect(page.locator('#savePdf')).toBeDisabled();
  await expect(page.locator('#pdfPreview')).toBeHidden();
  await page.click('#centerQr');
  await expect(page.locator('#pdfX')).toHaveValue('110.000');
  await page.fill('#pdfX', '30');
  await page.fill('#pdfY', '85');
  await page.fill('#pdfTitle', 'Сканируй QR');
  await page.fill('#pdfOrg', 'qr-kit (OSS)');
  await expect(page.locator('#pdfPreview')).toHaveAttribute('viewBox', '0 0 420 600');
  await expect(page.locator('#pdfPreview image')).toHaveAttribute('y', '315');
  await page
    .locator('#pdfPanel')
    .screenshot({ path: 'dist/' + test.info().project.name + '/print.png' });
  const pending = page.waitForEvent('download');
  await page.click('#savePdf');
  const file = await pending;
  await file.saveAs('dist/' + test.info().project.name + '/custom.pdf');
  const text = readFileSync(await file.path()).toString('latin1');
  expect(text).toContain('/MediaBox [0 0 420 600]');
  expect(text).toContain('200 0 0 200 30 85 cm /ImQR');
  expect(text).toContain('cm /Text');
  expect(text).toContain('qr-kit');
  await page.fill('#value', '');
  await expect(page.locator('#pdfPreview image')).toHaveCount(0);
  await expect(page.locator('#download')).toBeDisabled();
  await expect(page.locator('#savePdf')).toBeDisabled();
});
test('auto logo checks both readers and cancels previous fits', async ({ page }) => {
  await page.click('#styles [data-style=Logo]');
  await page.check('#dual');
  await expect(page.locator('#fitStatus')).toContainText('jsQR + ZXing');
  await expect(page.locator('#download')).toBeEnabled();
  const size = (await page.textContent('#fitStatus')).match(/(\d+) px/)[1];
  await expect(page.locator('#code')).toContainText('logoSize: ' + size);
  await page.screenshot({ path: 'dist/' + test.info().project.name + '/logo.png', fullPage: true });
  await page.fill('#value', 'a'.repeat(230));
  await page.fill('#value', 'LATEST URL');
  await expect(page.locator('#download')).toBeDisabled();
  await expect(page.locator('#code')).toContainText('LATEST URL');
  await expect(page.locator('#download')).toBeEnabled();
  await page.selectOption('#size', '128');
  await page.locator('#fg').evaluate((el) => {
    el.value = '#ffffff';
    el.dispatchEvent(new Event('input'));
  });
  await page.locator('#accent').evaluate((el) => {
    el.value = '#ffffff';
    el.dispatchEvent(new Event('input'));
  });
  await expect(page.locator('#status')).toHaveText('Scan failed');
  await expect(page.locator('#download')).toBeDisabled();
  await expect(page.locator('#copyCode')).toBeDisabled();
  await expect(page.locator('#qr')).toBeHidden();
  await page.click('#reset');
  await expect(page.locator('#download')).toBeEnabled();
});
test('panels fit on a phone and tablet', async ({ page }) => {
  for (const width of [320, 390, 768, 1101]) {
    await page.setViewportSize({ width, height: 800 });
    for (const id of ['link', 'pdf']) {
      await page.click('#' + id + 'Toggle');
      await expect(page.locator('#' + id + 'Panel')).toBeVisible();
      expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(width);
      if (width === 390)
        await page
          .locator('#' + id + 'Panel')
          .screenshot({ path: 'dist/' + test.info().project.name + '/mobile-' + id + '.png' });
    }
  }
});
