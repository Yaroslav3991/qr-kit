const { test, expect } = require('@playwright/test');
const { buildSync } = require('esbuild');

// Serve the test application and the module worker entirely through Playwright.
const bundle = (entry) =>
  buildSync({
    stdin: { contents: entry, resolveDir: process.cwd(), loader: 'jsx' },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'browser',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
  }).outputFiles[0].text;
const application = bundle(`
 import {createRoot} from 'react-dom/client'
 import {StrictMode} from 'react'
 import PrintCard from './examples/PrintCard.jsx'
 import {verifiedLogo} from './examples/verified-logo.js'
 window.brand=verifiedLogo
 window.renderCard=value=>root.render(<PrintCard value={value}/>)
 import QR,{useQrWorker} from 'qr-kit/react'
 import {makeQr,renderQrToCanvas} from 'qr-kit'
 window.events=[]
 function App({text,eccLevel}){
   const {model,pending,error}=useQrWorker(text,{maxVersion:1,eccLevel})
   const state=pending?'pending':error?'failed':model?['ready',model.size,model.modules instanceof Uint8Array,model.functionMask instanceof Uint8Array].join(' '):'empty'
   window.events.push({text,state})
   return <>
    <QR value={text} eccLevel={eccLevel} maxVersion={1} fnColor="#296" rounded onEccFallback={()=>window.falls++}/>
    <QR value={text} eccLevel={eccLevel} maxVersion={1} fallbackToL={false} renderError={e=><span id="reason">{e.name}</span>}/>
    <output data-ecc={model?.eccLevel}>{state}</output>
   </>
 }
 window.falls=0
 const root=createRoot(document.querySelector('main'))
 window.show=(text,eccLevel='M')=>root.render(<StrictMode><App text={text} eccLevel={eccLevel}/></StrictMode>)
 window.show('a')
 renderQrToCanvas(makeQr('a'),document.querySelector('canvas'),{size:232,rounded:true,fnColor:'#ff0000'})
`);
const worker = bundle("import 'qr-kit/worker/qr.worker'");
async function mount(page) {
  await page.route('https://test.invalid/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/')
      return route.fulfill({
        contentType: 'text/html',
        body: '<main></main><canvas></canvas><script src="/react/app.js" type="module"></script>',
      });
    if (path === '/react/app.js' || path === '/worker/qr.worker.js')
      return route.fulfill({
        contentType: 'text/javascript',
        body: path.startsWith('/worker/') ? worker : application,
      });
    return route.abort();
  });
  await page.goto('https://test.invalid/');
}
test('React StrictMode, Canvas and real module Worker respond to changing input', async ({
  page,
}) => {
  await mount(page);
  const state = page.locator('output');
  await expect(state).toHaveText('ready 21 true true');
  const color = await page
    .locator('canvas')
    .evaluate((el) => [...el.getContext('2d').getImageData(34, 34, 1, 1).data]);
  expect(color).toEqual([255, 0, 0, 255]);
  await page.evaluate(() => window.show('A'.repeat(16)));
  await expect(state).toHaveText('failed');
  await expect(page.locator('svg')).toHaveAttribute('data-ecc', 'L');
  await expect(page.locator('#reason')).toHaveText('QrInputTooLongError');
  expect(await page.evaluate(() => window.falls)).toBe(1);
  expect(await page.evaluate(() => window.events.find((x) => x.text.length === 16).state)).toBe(
    'pending',
  );
  await page.evaluate(() => window.show('new'));
  await expect(state).toHaveText('ready 21 true true');
  await page.evaluate(() => window.show(''));
  await expect(state).toHaveText('empty');
});
test('unavailable workers report errors instead of hanging', async ({ page }) => {
  await page.addInitScript(() => {
    window.Worker = class {
      constructor() {
        throw Error('Worker disabled');
      }
    };
  });
  await mount(page);
  await expect(page.locator('output')).toHaveText('failed');
});

test('example logo and printable card run in an app bundle', async ({ page }) => {
  await mount(page);
  const result = await page.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#234be3';
    ctx.fillRect(0, 0, 64, 64);
    const fit = await window.brand('https://example.org', c.toDataURL());
    window.renderCard('https://example.org');
    return [fit.logoSize, fit.svg.includes('<image')];
  });
  expect(result[0]).toBeGreaterThanOrEqual(8);
  expect(result[1]).toBe(true);
  const event = page.waitForEvent('download');
  await page.click('button');
  expect((await event).suggestedFilename()).toBe('card.pdf');
});
test('worker restarts after a failed message and cleans up on unmount', async ({ page }) => {
  await page.addInitScript(() => {
    const Original = window.Worker;
    window.terminated = 0;
    window.Worker = class extends Original {
      postMessage(...args) {
        if (!window.terminated) throw new Error('first send failed');
        super.postMessage(...args);
      }
      terminate() {
        window.terminated++;
        super.terminate();
      }
    };
  });
  await mount(page);
  await expect(page.locator('output')).toHaveText('ready 21 true true');
  expect(await page.evaluate(() => window.terminated)).toBe(1);
  await page.evaluate(() => window.show('new text'));
  await page.evaluate(() => window.renderCard('new card'));
  await expect(page.locator('output')).toHaveCount(0);
  await page.evaluate(() => window.show('again'));
  await expect(page.locator('output')).toHaveText('ready 21 true true');
});
test('explicit H and Q survive React and the worker without downgrade', async ({ page }) => {
  await mount(page);
  for (const ecc of ['H', 'Q']) {
    await page.evaluate((level) => window.show('hi', level), ecc);
    await expect(page.locator('output')).toHaveAttribute('data-ecc', ecc);
    await expect(page.locator('svg').first()).toHaveAttribute('data-ecc', ecc);
    await page.evaluate((level) => window.show('x'.repeat(12), level), ecc);
    await expect(page.locator('output')).toHaveText('failed');
    await expect(page.locator('svg')).toHaveCount(0);
    expect(await page.evaluate(() => window.falls)).toBe(0);
  }
});
