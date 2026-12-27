// npm run test:consumer checks a locally packed tarball in a separate project (Node >=22.15).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';
import ts from 'typescript';
const base = resolve('dist');
mkdirSync(base, { recursive: true });
const cwd = mkdtempSync(join(base, 'pack-v3-'));
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const write = (file, content) => writeFileSync(join(cwd, file), content);
const report = [];
function run(command, args, opts = {}) {
  const r = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
    ...opts,
  });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error([r.stdout, r.stderr].join('\n').trim() || 'exit ' + r.status);
  return r.stdout.trim();
}
const npm = (args) =>
  run(
    'npm',
    [...args, '--cache', '../.cache', '--ignore-scripts', '--offline', '--no-audit', '--no-fund'],
    { shell: process.platform === 'win32' },
  );
async function check(name, action) {
  try {
    const value = await action();
    report.push({ name, pass: true, value });
    console.log('PASS', name);
  } catch (e) {
    report.push({ name, pass: false, error: e.message });
    console.error('FAIL', name, e.message.slice(0, 1800));
    process.exitCode = 1;
  }
}
console.log(
  'Testing local npm pack, fixture:',
  cwd,
  'Node',
  process.version,
  'TypeScript',
  ts.version,
);
write('package.json', JSON.stringify({ name: 'consumer-v3', private: true, type: 'module' }));
const [pack] = JSON.parse(npm(['pack', '../..', '--pack-destination', '.', '--json']));
assert.equal(pack.name, 'qr-kit');
assert.equal(pack.version, readJson(resolve('package.json')).version);
assert.equal(pack.filename, 'qr-kit-' + pack.version + '.tgz');
write('pack.json', JSON.stringify(pack, null, 2));
npm(['install', '--omit=peer', './' + pack.filename]);
mkdirSync(join(cwd, 'react-app'));
write(
  'react-app/package.json',
  JSON.stringify({ name: 'react-consumer', type: 'module', private: true }),
);
npm(['install', '--prefix', 'react-app', '--omit=peer', './' + pack.filename]);
assert(existsSync(join(cwd, 'react-app/node_modules/qr-kit/package.json')));
const root = join(cwd, 'node_modules', 'qr-kit');
const manifest = readJson(join(root, 'package.json'));
await check('single root README matches the source after installation', () => {
  const readmes = pack.files.filter(({ path }) => /(^|\/)readme(\.|$)/i.test(path));
  assert.deepEqual(readmes.map(({ path }) => path), ['README.md']);
  const source = readFileSync(resolve('README.md'));
  assert.ok(source.length > 0);
  assert.deepEqual(readFileSync(join(root, 'README.md')), source);
  return { bytes: source.length };
});
const original = [
  'qr/qr-core',
  'utils/layout',
  'utils/url',
  'utils/link',
  'utils/logo',
  'renderers/svg',
  'renderers/canvas',
  'utils/raster',
  'utils/jpegQr',
  'utils/poster',
  'utils/pdf',
  'worker/qr.worker',
];
const required = [
  'qr-kit',
  ...['core', 'react', 'browser', 'logo', ...original].map((s) => 'qr-kit/' + s),
];
const actual = Object.keys(manifest.exports).map((s) => s.replace(/^\./, 'qr-kit'));
const allPaths = [...new Set([...required, ...actual])].filter(
  (x) => !x.includes('*') && !x.endsWith('.json'),
);
const plain = allPaths.filter((x) => x !== 'qr-kit/react' && !x.startsWith('qr-kit/react/'));
await check('public paths and tarball', () => {
  const missing = required.filter((s) => !actual.includes(s));
  assert.deepEqual(missing, [], 'missing: ' + missing.join(', '));
  assert(!existsSync(join(cwd, 'node_modules/react')), 'unexpected React install in test fixture');
  return { bytes: pack.size, files: pack.files.length, paths: actual.length };
});
// React is present one level up for SSR. Deny inherited React in non-React tests.
write(
  'deny-react.mjs',
  `
import {registerHooks} from 'node:module';
registerHooks({resolve(id,ctx,next){
  if (/^react(?:-dom)?(?:\\/|$)/.test(id)) throw new Error('React not allowed in this test: '+id);
  return next(id,ctx);
}});
`,
);
const js = (code, denyReact = true) =>
  run(process.execPath, [
    ...(denyReact ? ['--import', './deny-react.mjs'] : []),
    '--input-type=module',
    '-e',
    code,
  ]);
const entry = (id) => `import {makeQr} from '${id}'; console.log(makeQr('test').size);`;
for (const id of ['qr-kit', 'qr-kit/core', 'qr-kit/qr/qr-core']) {
  await check(id + ' Node ESM without React', () => assert.equal(js(entry(id)), '21'));
  await check(id + ' browser bundle without React', async () => {
    const bundle = await build({
      stdin: { contents: entry(id), resolveDir: cwd },
      format: 'esm',
      bundle: true,
      platform: 'browser',
      minify: true,
      write: false,
      metafile: true,
      logLevel: 'silent',
      plugins: [
        {
          name: 'no-react',
          setup(b) {
            b.onResolve({ filter: /^react(-dom)?(\/|$)/ }, (args) => ({
              errors: [{ text: 'Unexpected React: ' + args.path }],
            }));
          },
        },
      ],
    });
    const bytes = bundle.outputFiles[0].contents;
    return {
      minified: bytes.length,
      gzip: gzipSync(bytes).length,
      inputs: Object.keys(Object.values(bundle.metafile.outputs)[0].inputs).map((x) =>
        relative(cwd, resolve(x)),
      ),
    };
  });
}
for (const id of plain.filter(
  (name) => name.includes('/') && !['qr-kit/core', 'qr-kit/qr/qr-core'].includes(name),
)) {
  if (id === 'qr-kit/worker/qr.worker') {
    await check('worker file and dependency graph', async () => {
      const worker = fileURLToPath(
        js("console.log(import.meta.resolve('qr-kit/worker/qr.worker'))"),
      );
      assert(existsSync(worker));
      await build({
        entryPoints: [worker],
        bundle: true,
        platform: 'browser',
        format: 'esm',
        write: false,
        logLevel: 'silent',
      });
    });
  } else {
    await check('ESM without React: ' + id, () => {
      const keys = JSON.parse(
        js(
          'import * as api from ' +
            JSON.stringify(id) +
            ';console.log(JSON.stringify(Object.keys(api)))',
        ),
      );
      assert(keys.length > 0);
      return keys;
    });
  }
}
write(
  'react-app/ssr.mjs',
  `
import assert from 'node:assert/strict';
import {createElement,version} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import QR,{QRCodeGenerator,useQrCode,useQrWorker} from 'qr-kit/react';
assert.equal(QR,QRCodeGenerator);
assert.equal(typeof useQrCode,'function');
assert.equal(typeof useQrWorker,'function');
const callbacks=[];
const svg=renderToStaticMarkup(createElement(QR,{value:'https://example.com'}));
assert.match(svg,/<svg[ >]/);
assert.match(svg,/<path[ >]/);
const long=renderToStaticMarkup(createElement(QR,{value:'A'.repeat(16),maxVersion:1,onEccFallback:(a,b)=>callbacks.push([a,b])}));
await new Promise(resolve=>setTimeout(resolve,25));
assert.deepEqual(callbacks,[],'onEccFallback fired after SSR');
console.log('React',version,'default=named, hooks OK, SVG bytes',svg.length,'fallback markup',long.slice(0,128));
`,
);
await check('React native Node SSR, default + named + hooks and callback', () =>
  run(process.execPath, ['react-app/ssr.mjs']),
);
write(
  'plain.ts',
  plain.map((name, i) => 'import * as api' + i + ' from ' + JSON.stringify(name) + ';').join('\n') +
    `
import {makeQr} from 'qr-kit';
import {makeQr as makeCore} from 'qr-kit/core';
import {makeQr as makeLegacy} from 'qr-kit/qr/qr-core';
import {makeQrSvgString} from 'qr-kit/renderers/svg';
import {makeQrWithLogoSvg} from 'qr-kit/logo';
const one: number = makeQr('text').size;
const two: string = makeQrSvgString(makeCore('text'));
const three: string = makeQrWithLogoSvg(makeLegacy('text'), 'data:image/svg+xml;base64,QQ==');
// @ts-expect-error The encoder accepts a string.
makeQr(100);
`,
);
write(
  'react-app/react.tsx',
  `
import QR, {QRCodeGenerator,useQrCode,useQrWorker} from 'qr-kit/react';
const first = <QR eccLevel="H" value="https://example.com"/>;
const second = <QRCodeGenerator value="https://example.com"/>;
const hooks = [useQrCode, useQrWorker];
// @ts-expect-error Require a string payload.
const err = <QR value={99}/>;
`,
);
write(
  'server.ts',
  [
    "import {makeQr, makeQrSvgString, getLogoConstraints} from 'qr-kit';",
    "const model=makeQr('text',{eccLevel:'Q'});",
    'makeQrSvgString(model,{quietZoneModules:4});',
    'getLogoConstraints(model,{size:512,quietZoneModules:8});',
    '// @ts-expect-error Unsupported level',
    "makeQr('x',{eccLevel:'X'});",
  ].join('\n'),
);
for (const mode of ['NodeNext', 'Bundler']) {
  for (const file of ['server.ts', 'plain.ts', 'react.tsx']) {
    const react = file === 'react.tsx';
    await check('TypeScript ' + mode + ' ' + file, () => {
      const opts = {
        noEmit: true,
        ...(file === 'server.ts' ? { lib: ['lib.es2022.d.ts'] } : {}),
        strict: true,
        skipLibCheck: false,
        target: ts.ScriptTarget.ES2022,
        moduleResolution: ts.ModuleResolutionKind[mode],
        module: mode === 'NodeNext' ? ts.ModuleKind.NodeNext : ts.ModuleKind.ESNext,
        ...(react ? { jsx: ts.JsxEmit.ReactJSX } : { types: [] }),
      };
      const host = ts.createCompilerHost(opts);
      if (!react) {
        const denied = (path) =>
          /[/\\]node_modules[/\\](?:@types[/\\])?react(?:-dom)?(?:[/\\]|$)/.test(path);
        for (const method of ['fileExists', 'directoryExists', 'readFile']) {
          const orig = host[method].bind(host);
          host[method] = (path) =>
            denied(path) ? (method === 'readFile' ? undefined : false) : orig(path);
        }
      }
      const program = ts.createProgram([join(cwd, react ? 'react-app' : '.', file)], opts, host);
      const diagnostics = ts.getPreEmitDiagnostics(program);
      const log = ts.formatDiagnostics(diagnostics, host);
      write(mode + '-' + file + '.log', log);
      if (diagnostics.length) throw new Error(log);
      return react ? 'React typings enabled' : plain.length + ' paths, React typings unavailable';
    });
  }
}
await check('Runtime exports match TypeScript declarations', async () => {
  const opts = {
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
  };
  const files = Object.values(manifest.exports).map((item) => join(root, item.types));
  const program = ts.createProgram(files, opts),
    checker = program.getTypeChecker();
  for (const [key, item] of Object.entries(manifest.exports)) {
    if (key === './worker/qr.worker') continue;
    const mod = checker.getSymbolAtLocation(program.getSourceFile(join(root, item.types)));
    const declared = checker
      .getExportsOfModule(mod)
      .filter((s) => {
        const target = s.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(s) : s;
        return !!(target.flags & ts.SymbolFlags.Value);
      })
      .map((s) => s.name)
      .sort();
    const specifier = key.replace(/^\./, 'qr-kit');
    const actual = JSON.parse(
      js(
        'import * as api from ' +
          JSON.stringify(specifier) +
          ';console.log(JSON.stringify(Object.keys(api)))',
        key !== './react',
      ),
    );
    assert.deepEqual(actual.sort(), declared, specifier);
  }
});
write('results.json', JSON.stringify(report, null, 2));
console.log(
  report.filter((r) => r.pass).length + '/' + report.length + ' passed. Details:',
  join(cwd, 'results.json'),
);
