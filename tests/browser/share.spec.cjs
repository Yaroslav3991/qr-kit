const { test, expect } = require('@playwright/test');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const href = pathToFileURL(resolve('playground/index.html')).href;

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => {
    throw e;
  });
  page.on('request', (r) => {
    if (r.url().startsWith('http')) throw Error('Unexpected network access');
  });
  await page.goto(href);
  await expect(page.locator('#share')).toBeEnabled();
});
test('sample logo, local fitting and voluntary GitHub prompt after a verified export', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Try a sample logo' }).click();
  await expect(page.locator('#fitStatus')).toContainText('jsQR');
  await expect(page.locator('#starPrompt')).toBeHidden();
  const file = page.waitForEvent('download');
  await page.click('#download');
  expect((await file).suggestedFilename()).toBe('qr-logo.svg');
  await expect(page.locator('#starPrompt a')).toHaveAttribute(
    'href',
    'https://github.com/Yaroslav3991/qr-kit',
  );
  await expect(page.locator('#starPrompt')).toBeVisible();
  await page.fill('#value', '');
  await expect(page.locator('#starPrompt')).toBeHidden();
  await expect(page.locator('#share')).toBeDisabled();
});

test('sharing excludes content and imports only explicit design fields', async ({ page }) => {
  await page.click('#linkToggle');
  await page.fill('#payload', '{"private":"draft-secret"}');
  await page.click('#linkToggle');
  await page.fill('#value', 'qr-secret');
  await page.click('#tryLogo');
  await page.locator('#upload').setInputFiles(resolve('docs/one-pixel/logo-29.png'));
  await expect(page.locator('#qr')).toHaveAttribute('src', /image%2Fpng/);
  await page.selectOption('#format', 'PDF');
  await page.fill('#pdfTitle', 'private-title');
  await page.fill('#pdfOrg', 'my-org');
  await page.fill('#pageW', '610');
  await page.fill('#pdfX', '0.0000001');
  await page.click('#share');
  await expect(page.locator('#sampleWarning')).toBeVisible();
  const url = new URL(await page.inputValue('#shareUrl'));
  expect(url.origin + url.pathname).toBe('https://yaroslav3991.github.io/qr-kit/');
  expect(url.search).toBe('');
  const params = new URLSearchParams(url.hash.slice(1));
  expect([...params.keys()].sort()).toEqual(
    [
      'qr',
      'style',
      'size',
      'ecc',
      'fg',
      'accent',
      'bg',
      'margin',
      'format',
      'pageW',
      'pageH',
      'pdfSize',
      'pdfX',
      'pdfY',
    ].sort(),
  );
  expect(decodeURIComponent(url.hash)).not.toMatch(/secret|private-title|my-org|data:image|base64/);
  await page.goto(href + url.hash);
  await expect(page.locator('#value')).toHaveValue('https://github.com/Yaroslav3991/qr-kit');
  await expect(page.locator('#preset')).toHaveValue('Custom');
  await expect(page.locator('#pageW')).toHaveValue('610');
  expect(Number(await page.inputValue('#pdfX'))).toBe(1e-7);
  await expect(page.locator('#pdfTitle')).toHaveValue('Scan to open');
  await expect(page.locator('#qr')).toHaveAttribute('src', /image%2Fsvg/);
  await expect(page.locator('#savePdf')).toBeEnabled();
});

test('explicit UTF-8 sharing, copy, focus, narrow layout, reload and reset', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 620 });
  await page.click('[data-theme=dark]');
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (s) => {
          window.copied = s;
        },
      },
    }),
  );
  const text = 'Hello 🏷️ & + # / % Привет\n<em>text</em>';
  await page.fill('#value', text);
  await page.selectOption('#ecc', 'H');
  await page.selectOption('#size', '768');
  await page.click('#tryLogo');
  await page.check('#dual');
  await page.getByRole('button', { name: 'Share configuration' }).click();
  await page.check('#includeText');
  await expect(page.locator('#shareWarning')).toBeVisible();
  await page.click('#copyShare');
  await expect(page.locator('#shareResult')).toHaveText('Link copied');
  const url = new URL(await page.evaluate(() => window.copied));
  expect(new URLSearchParams(url.hash.slice(1)).get('text')).toBe(text);
  expect(await page.locator('dialog').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await page.keyboard.press('Escape');
  await expect(page.locator('#share')).toBeFocused();
  await page.click('#share');
  await expect(page.locator('#includeText')).not.toBeChecked();
  expect(await page.inputValue('#shareUrl')).not.toContain('text=');
  await page.goto(href + url.hash);
  await page.reload();
  await expect(page.locator('#value')).toHaveValue(text);
  await expect(page.locator('#ecc')).toHaveValue('H');
  await expect(page.locator('#size')).toHaveValue('768');
  await expect(page.locator('#dual')).toBeChecked();
  await expect(page.locator('#fitStatus')).toContainText('ZXing');
  await page.click('#reset');
  await expect(page.locator('#value')).toHaveValue('https://github.com/Yaroslav3991/qr-kit');
  expect(new URL(page.url()).hash).toBe('');
});
test('invalid fragments are rejected without partial updates', async ({ page }) => {
  await page.click('#share');
  const design = new URL(await page.inputValue('#shareUrl')).hash;
  await page.keyboard.press('Escape');
  await page.fill('#value', 'keep my design');
  for (const hash of [
    design + '&ecc=L',
    design + '&upload=x',
    design.replace('style=Duo', 'style=Other'),
    design + '&text=' + 'x'.repeat(380),
    design.replace('format=SVG', 'format=PDF&pageW=100'),
  ]) {
    await page.goto(href + hash);
    await expect(page.locator('#toast')).toContainText('invalid');
    await expect(page.locator('#value')).toHaveValue('keep my design');
  }
  await expect(page.locator('#download')).toBeEnabled();
});
