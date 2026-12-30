const { test, expect } = require('@playwright/test');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
test.use({ hasTouch: true, deviceScaleFactor: 2, viewport: { width: 390, height: 844 } });
test('touch controls, H logo and a verified JPEG at phone width', async ({ page }, info) => {
  page.on('pageerror', (error) => {
    throw error;
  });
  await page.goto(pathToFileURL(resolve('playground/index.html')).href);
  await page.locator('button[data-theme=dark]').tap();
  await page.selectOption('#ecc', 'H');
  await page.fill('#value', 'Кофе ☕');
  await page.locator('#styles [data-style=Logo]').tap();
  await expect(page.locator('#fitStatus')).toContainText('jsQR');
  await expect(page.locator('#code')).toContainText("eccLevel: 'H'");
  await expect(page.locator('#download')).toBeEnabled();
  await page.selectOption('#format', 'JPEG');
  const pending = page.waitForEvent('download');
  await page.locator('#download').tap();
  await expect(page.locator('#exportStatus')).toHaveText(/^JPEG verified · jsQR matched · \d+\sB$/);
  await (await pending).saveAs('dist/' + info.project.name + '/touch.jpeg');
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: 'dist/' + info.project.name + '/touch.png', fullPage: true });
});
