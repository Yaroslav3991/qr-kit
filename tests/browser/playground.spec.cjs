const { test, expect } = require('@playwright/test');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const { readFileSync } = require('node:fs');
const { buildSync } = require('esbuild');
const href = pathToFileURL(resolve('playground/index.html')).href;
const matched = async (p) => {
  await expect(p.locator('#status')).toHaveText('Scan matched');
  await expect(p.locator('#readings strong').last()).not.toHaveText('—');
};
test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => {
    throw e;
  });
  page.on('request', (r) => {
    if (r.url().startsWith('http')) throw Error('Network ' + r.url());
  });
  await page.goto(href);
  await page.evaluate(() => document.fonts.ready);
  await matched(page);
});
test('two themes, desktop, style comparison and narrow layouts', async ({ page }) => {
  await page.screenshot({
    path: 'dist/' + test.info().project.name + '/light.png',
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Dark theme' }).click();
  await page.screenshot({ path: 'dist/' + test.info().project.name + '/dark.png', fullPage: true });
  await page.locator('#compare').click();
  await expect(page.locator('#variations strong[data-pass]')).toHaveCount(4);
  await page
    .locator('#gallery')
    .screenshot({ path: 'dist/' + test.info().project.name + '/compare.png' });
  await page.locator('#closeGallery').click();
  await page.getByRole('button', { name: 'Light theme' }).click();
  for (const width of [1440, 1366, 1181, 1101, 1024, 820, 768, 600, 390, 360, 320]) {
    await page.setViewportSize({ width, height: width > 1200 ? 768 : 844 });
    const info = await page.evaluate(() => ({
      doc: document.body.scrollWidth,
      top: document.querySelector('#qr').getBoundingClientRect().top,
      bottom: document.querySelector('#download').getBoundingClientRect().bottom,
      overflow: [...document.querySelectorAll('.colors span,button,select')]
        .filter((x) => x.scrollWidth > x.clientWidth + 1)
        .map((x) => x.textContent.slice(0, 30)),
    }));
    console.log(width, info);
    expect(info.doc).toBeLessThanOrEqual(width);
    expect(info.top).toBeLessThan(500);
    const image = await page.locator('#qr').boundingBox();
    expect(image.height).toBeGreaterThan(180);
    expect(Math.abs(image.width - image.height)).toBeLessThan(1);
    expect(info.overflow).toEqual([]);
    if ([1366, 390, 768].includes(width))
      await page.screenshot({
        path: 'dist/' + test.info().project.name + '/view-' + width + '.png',
        fullPage: true,
      });
  }
});
test('Escape closes only the focused comparison and returns to Compare', async ({ page }) => {
  const compare = page.locator('#compare');
  const gallery = page.locator('#gallery');
  const style = page.locator('#styles [data-style=Rounded]');
  await style.click();
  await page.locator('#value').fill('Compare test');
  await page.locator('#fg').fill('#112233');
  await matched(page);
  const colors = () =>
    page.locator('#fg, #accent, #bg').evaluateAll((els) => els.map((e) => e.value));
  const before = await colors();

  await compare.press('Enter');
  await expect(page.locator('#closeGallery')).toBeFocused();
  await page.locator('#share').click();
  await expect(page.locator('#shareDialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#shareDialog')).toBeHidden();
  await expect(page.locator('#share')).toBeFocused();
  await expect(gallery).toBeVisible();
  await expect(compare).toHaveAttribute('aria-expanded', 'true');

  await page.locator('#variations button').first().press('Escape');
  await expect(gallery).toBeHidden();
  await expect(compare).toBeFocused();
  await expect(compare).toHaveAttribute('aria-expanded', 'false');
  await expect(style).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#value')).toHaveValue('Compare test');
  expect(await colors()).toEqual(before);
});
test('code samples for all styles reproduce the displayed SVG', async ({ page }) => {
  for (const style of ['Duo', 'Rounded', 'Classic', 'Logo']) {
    await page.locator('#styles [data-style=' + style + ']').click();
    await matched(page);
    const button = page.locator('#copyCode');
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (t) => {
            window.copied = t;
          },
        },
        configurable: true,
      });
    });
    await button.click();
    const js = await page.evaluate(() => window.copied);
    const display = await page.locator('#qr').getAttribute('src');
    const compile = (source, loader) =>
      buildSync({
        stdin: { resolveDir: process.cwd(), contents: source, loader },
        bundle: true,
        write: false,
        platform: 'node',
        format: 'cjs',
        jsx: 'automatic',
      }).outputFiles[0].text;
    const bundled = compile(js + '\nmodule.exports=svg', 'js');
    const m = { exports: {} };
    new Function('module', 'exports', 'require', bundled)(m, m.exports, require);
    expect(m.exports).toEqual(decodeURIComponent(display.split(',')[1]));
    await page.locator('[data-lang=React]').click();
    await button.click();
    const jsx = await page.evaluate(() => window.copied);
    const react = compile(jsx + '\nexport const codeSrc = Code().props.src', 'jsx');
    const comp = { exports: {} };
    new Function('module', 'exports', 'require', react)(comp, comp.exports, require);
    expect(comp.exports.codeSrc).toEqual(display);
    await page.locator('[data-lang=JavaScript]').click();
  }
});
test('changed input and invalid scans cannot export old payload', async ({ page }) => {
  await page.locator('#value').fill('Привет 🔎');
  await matched(page);
  await page.locator('#value').fill('x'.repeat(288));
  await expect(page.locator('#download')).toBeDisabled();
  await expect(page.locator('#copyCode')).toBeDisabled();
  await expect(page.locator('#qr')).toBeHidden();
  await page.locator('#ecc').selectOption('L');
  await matched(page);
  await page.locator('#value').fill('');
  await expect(page.locator('#download')).toBeDisabled();
  await page.locator('#reset').click();
  await page.locator('#styles [data-style=Classic]').click();
  await page.locator('#fg').evaluate((el) => {
    el.value = '#ffffff';
    el.dispatchEvent(new Event('input'));
  });
  await expect(page.locator('#status')).toHaveText('Scan failed');
  await expect(page.locator('#download')).toBeDisabled();
  await page.locator('#reset').click();
  await matched(page);
});
test('file type, logo upload and exports', async ({ page }) => {
  await page.locator('#styles [data-style=Logo]').click();
  await page.locator('#upload').setInputFiles({
    name: 'logo.png',
    mimeType: 'image/png',
    buffer: await page.locator('#styles [data-style=Logo] img').screenshot(),
  });
  await expect(page.locator('#qr')).toHaveAttribute('src', /image%2Fpng/);
  await matched(page);
  for (const fmt of ['SVG', 'PNG', 'JPEG', 'PDF']) {
    await page.selectOption('#format', fmt);
    const event = page.waitForEvent('download');
    await page.click('#download');
    await expect(page.locator('#exportStatus')).toContainText(fmt + ' verified');
    const file = await event,
      bytes = readFileSync(await file.path());
    console.log(file.suggestedFilename(), bytes.length);
    expect(bytes.length).toBeGreaterThan(1000);
    if (fmt === 'SVG')
      expect(bytes.toString()).toEqual(
        decodeURIComponent((await page.locator('#qr').getAttribute('src')).split(',')[1]),
      );
    if (fmt === 'PDF') expect(bytes.toString('ascii', 0, 4)).toBe('%PDF');
    await file.saveAs('dist/' + test.info().project.name + '/test-qr.' + fmt.toLowerCase());
  }
});
