// node scripts/llms.mjs [--check] writes or verifies the two public text files.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8').replaceAll('\r\n', '\n').trimEnd();
const pkg = JSON.parse(read('package.json'));
const repo = 'https://github.com/Yaroslav3991/qr-kit';
const raw = 'https://raw.githubusercontent.com/Yaroslav3991/qr-kit/main';
const site = 'https://yaroslav3991.github.io/qr-kit/';
const examples = [
  ['Node.js SVG', 'server.mjs', 'js'],
  ['Next.js App Router server component', 'NextQr.tsx', 'tsx'],
  ['React print card', 'PrintCard.jsx', 'jsx'],
  ['Vue 3 image', 'QrImage.vue', 'vue'],
  ['Svelte 5 image', 'QrCode.svelte', 'svelte'],
  ['Logo fitting with jsQR', 'verified-logo.js', 'js'],
];
const link = (path, label) => `- [${label}](${raw}/${path})`;
const index = `# ${pkg.name}

> QR codes for JavaScript and React. Version ${pkg.version} ships ESM and TypeScript declarations. The core has zero required runtime dependencies.

Install with \`npm install qr-kit@3\`. Import \`makeQr\` and \`makeQrSvgString\` from \`qr-kit/core\` for server or browser SVG. The root adds Canvas and logos. Import the default React component from \`qr-kit/react\`. For logo fitting use \`qr-kit/logo\`. File downloads and optional verification live in \`qr-kit/browser\`.

The encoder uses UTF-8 byte mode, versions 1–12 and error correction L, M, Q or H. It defaults to M and a maximum version of 6 (106 bytes). Pass \`qrBudgetBytes: qrCapacity(options)\` to \`buildQrLink\` to match the encoder. The playground verifies finished files automatically. Library users supply a decoder and, for PDF verification, a renderer.

## API and recipes

- [Full reference](${site}llms-full.txt) with examples and exact TypeScript declarations for every package export
${link('docs/integration.md', 'SVG, React, link budgets, verified PNG and PDF downloads, troubleshooting')}
${link('examples/README.md', 'Framework integration instructions')}
${link('MIGRATION.md', 'Migration from 2.x')}
${link('package.json', 'Package exports and peer dependencies')}

## Examples

${examples.map(([label, file]) => link('examples/' + file, label)).join('\n')}

## Optional

- [Offline-capable playground](${site})
- [npm package](https://www.npmjs.com/package/${pkg.name})
- [Source and issue tracker](${repo})
${link('docs/scan-tests.md', 'Scan tests and limitations')}
${link('DECISIONS.md', 'Architecture')}
${link('LICENSE', 'MIT license')}`;

// Public names come from the package export map. The verification types are
// re-exported by qr-kit/browser and do not have their own import path.
const declarations = new Map();
for (const [path, entry] of Object.entries(pkg.exports)) {
  const name = path === '.' ? pkg.name : pkg.name + path.slice(1);
  const file = entry.types.slice(2);
  if (!declarations.has(file)) declarations.set(file, []);
  declarations.get(file).push(name);
}
declarations.set('types/verify.d.ts', ['qr-kit/browser (verification types)']);
const block = (label, file, language) =>
  `### ${label}\n\n[${file}](${raw}/${file})\n\n\`\`\`${language}\n${read(file)}\n\`\`\``;
const apiBlock = ([file, names]) => {
  const [primary, ...aliases] = names.sort((a, b) => a.length - b.length);
  return [
    ...aliases.map(
      (name) => `### ${name}\n\nAlias of \`${primary}\`. Both paths provide the exports below.`,
    ),
    block(primary, file, 'ts'),
  ].join('\n\n');
};
const guide = read('docs/integration.md')
  .replace(/^#[^\n]+\n+/, '')
  .replace(/^## /gm, '### ');
const full = `# ${pkg.name} ${pkg.version}

> Integration recipes, framework examples and public TypeScript declarations. See the [short index](${site}llms.txt) for individual resources.

## Integration recipes

${guide}

## Framework examples

${examples.map(([label, file, language]) => block(label, 'examples/' + file, language)).join('\n\n')}

## Public API

Import using the package names in the headings. The declaration files use relative paths internally. The worker entry installs a message listener and has no named exports. Use it as a module worker.

${[...declarations].map(apiBlock).join('\n\n')}`;

for (const [path, content] of [
  ['llms.txt', index],
  ['llms-full.txt', full],
]) {
  const url = new URL(path, root);
  if (process.argv.includes('--check')) {
    if (!existsSync(url) || read(url) !== content) {
      console.error(`${path} is stale. Run node scripts/llms.mjs and commit both text files.`);
      process.exitCode = 1;
    }
  } else {
    writeFileSync(url, content + '\n');
  }
}
