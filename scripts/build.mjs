import { deflateSync } from 'node:zlib';
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const read = (p) => readFileSync(p, 'utf8').replaceAll('\r\n', '\n');
const embed = (file) =>
  'data:font/woff2;base64,' + readFileSync('node_modules/' + file).toString('base64');
const fonts = {
  manrope: '@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2',
  plex: '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2',
};
let css = read('playground/src/styles.css') + '\n' + read('playground/src/tools.css');
for (const [key, file] of Object.entries(fonts)) css = css.replace('@' + key + '@', embed(file));
const bundle = await build({
  entryPoints: ['playground/src/view.js'],
  bundle: true,
  minify: true,
  write: false,
  target: 'es2020',
  legalComments: 'inline',
});
const js = bundle.outputFiles[0].text;
const packModule = (name) =>
  deflateSync(readFileSync('node_modules/pdfjs-dist/build/' + name + '.min.mjs'), {
    level: 9,
  }).toString('base64');
const notices = [
  'node_modules/pdfjs-dist/LICENSE',
  'LICENSE',
  'node_modules/@zxing/library/LICENSE',
  'node_modules/jsqr/LICENSE',
  'node_modules/@fontsource-variable/manrope/LICENSE',
  'node_modules/@fontsource/ibm-plex-mono/LICENSE',
]
  .map((f) => f + '\n' + read(f))
  .join('\n\n')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;');
const page = read('playground/src/template.html')
  .replace('<!-- pdf-reader -->', () => packModule('pdf'))
  .replace('<!-- pdf-worker -->', () => packModule('pdf.worker'))
  .replace('@version@', JSON.parse(read('package.json')).version)
  .replace('<!-- tools -->', () => read('playground/src/tools.html'))
  .replace('/* styles */', () => css)
  .replace('/* script */', () => js)
  .replace('<!-- notices -->', () => notices);
writeFileSync('playground/index.html', page.replace(/[ \t]+$/gm, '').trimEnd() + '\n');
