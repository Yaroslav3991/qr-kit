// Separate install. Run "npm test --prefix tests/examples" from the project root.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { compile } from 'svelte/compiler';
import { render } from 'svelte/server';
import { compileScript, parse } from 'vue/compiler-sfc';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { makeQr, makeQrPath, makeQrSvgString } from 'qr-kit/core';

const examples = resolve(import.meta.dirname, '../../examples');
const dir = join(import.meta.dirname, 'dist');
mkdirSync(join(dir, 'app'), { recursive: true });
const value = 'https://example.org/hello?name=東京&seat=2';
const tooLong = 'x'.repeat(288);
const model = makeQr(value, { maxVersion: 12 });
const svg = (size) => makeQrSvgString(model, { size, fnColor: '#234be3' });
const file = (name) => readFileSync(join(examples, name), 'utf8');
const write = (name, code) => writeFileSync(join(dir, name), code);
async function load(name, code) {
  write(name, code);
  return (await import(pathToFileURL(join(dir, name)))).default;
}

// Copy the CLI to resolve qr-kit from the isolated install.
copyFileSync(join(examples, 'server.mjs'), join(dir, 'server.mjs'));
function cli(input) {
  return spawnSync(process.execPath, ['server.mjs', input], {
    cwd: dir,
    encoding: 'utf8',
  });
}
const ok = cli(value);
assert.equal(ok.status, 0, ok.stderr);
assert.equal(
  ok.stdout,
  makeQrSvgString(model, {
    size: 512,
    title: 'Open the site',
    fnColor: '#234be3',
  }),
);
const overflow = cli(tooLong);
assert.equal(overflow.status, 1);
assert.equal(overflow.stdout, '');
assert.match(overflow.stderr, /288 bytes.*287 bytes/);
console.log('Node CLI passed');

async function checkImage(name, renderImage) {
  const html = await renderImage(value);
  assert.ok(html.includes(encodeURIComponent(svg(256))), name + ' did not render the expected SVG');
  assert.match(html, /alt="Seat"/);
  assert.match(await renderImage(tooLong), /role="alert"/);
  assert.doesNotMatch(await renderImage(''), /<img/);
  console.log(name + ' passed');
}

const { descriptor, errors } = parse(file('QrImage.vue'), {
  filename: 'QrImage.vue',
});
assert.deepEqual(errors, []);
const vue = compileScript(descriptor, { id: 'qr', inlineTemplate: true });
const VueImage = await load('vue.mjs', vue.content);
await checkImage('Vue 3', (value) =>
  renderToString(createSSRApp(VueImage, { value, alt: 'Seat' })),
);

const svelte = file('QrCode.svelte');
compile(svelte, { generate: 'client' });
const SvelteImage = await load('svelte.mjs', compile(svelte, { generate: 'server' }).js.code);
await checkImage(
  'Svelte 5',
  async (value) => (await render(SvelteImage, { props: { value, alt: 'Seat' } })).body,
);

// Build the real App Router boundary, including a React Client Component.
for (const name of ['NextQr.tsx', 'PrintCard.jsx']) {
  copyFileSync(join(examples, name), join(dir, 'app', name));
}
write(
  'app/layout.tsx',
  'export default function Layout({children}: {children: React.ReactNode}) {return <html lang="en"><body>{children}</body></html>}',
);
write(
  'app/page.tsx',
  `import NextQr from './NextQr';
import PrintCard from './PrintCard';
const value = ${JSON.stringify(value)};
export default function Page() {
  return <><NextQr value={value} /><NextQr value={'x'.repeat(288)} /><PrintCard value={value} /></>
}`,
);
write(
  'next.config.mjs',
  'export default { outputFileTracingRoot: process.cwd(), experimental: { cpus: 1 } };',
);
const next = createRequire(import.meta.url).resolve('next/dist/bin/next');
const build = spawnSync(process.execPath, [next, 'build', '--webpack'], {
  cwd: dir,
  stdio: 'inherit',
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' },
});
if (build.error) throw build.error;
assert.equal(build.status, 0);
const page = readFileSync(join(dir, '.next/server/app/index.html'), 'utf8');
assert.ok(page.includes(makeQrPath(model, { size: 256 })));
assert.match(page, /role="alert"/);
assert.match(page, /data-ecc="M"/);
assert.match(page, /Download PDF/);
console.log('Next.js App Router and React passed');
