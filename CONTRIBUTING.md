# Contributing to qr-kit

Use Node 22.15 or newer and npm. Run `npm ci` in a fresh checkout. Development dependencies power the tests and offline demo. Keep the base encoder free of runtime dependencies.

| Command | What it checks |
| --- | --- |
| `npm test` | Unit tests, deterministic properties, reference snapshots and error cases |
| `npm run test:interop` | qrcode matrices, jsQR bytes, ZXing bytes and logo scans |
| `npm run test:consumer` | Local pack and install, ESM and esbuild without React, React SSR, NodeNext and Bundler types |
| `npm run build` | Rebuild the standalone playground with local fonts, licenses and readers |
| `npm run test:browser` | Browser layouts, copied code, export files, link and PDF controls, worker and examples |
| `npm run size` | esbuild minified and gzip bytes by entry, with React external |
| `npm run check` | Unit, interoperability, consumer, build and browser steps in sequence |

Install the Playwright engines with `npx playwright install firefox webkit`. Chrome is required, and Windows runs Edge as well. If missing, install the corresponding channels with Playwright. Use `npm run test:browser -- --project=firefox` for a single browser. Browser snapshots, example downloads and consumer projects go under ignored `dist/`. Consumer tests use offline npm installs after the development dependencies have been installed.

Run `npm run test:files` after the full browser suite to recheck downloaded artifacts independently. It requires Python with OpenCV and a working `pdftoppm` from Poppler. On Linux CI this runs after Chrome, Firefox and WebKit. On Windows it includes Edge. Artifacts are stored in `dist/<project>/`.

## Documentation and framework examples

Run `node scripts/llms.mjs` after updating declarations, integration recipes, package exports or examples. Commit both generated text files. Use `node scripts/llms.mjs --check` to detect stale output and `node docs/one-pixel/verify.cjs` to check the scanner comparison.

Run `npm ci --prefix tests/examples --ignore-scripts` and `npm test --prefix tests/examples` to compile the framework samples against the published package in isolation. This also builds a small Next.js project. The example dependencies stay out of the library.

## Changes

1. Reproduce the issue on a small, non-sensitive input and add a test. Include the QR version, correction level, output size and reader when relevant.
2. Update the code in [the appropriate directory](DECISIONS.md) and keep package exports aligned with their declarations.
3. Rebuild the playground after touching library or demo sources. Include the generated HTML so users can open it offline.
4. Run `npm run check` and inspect the size report. Explain intentional changes to images, import paths or error handling in the changelog.

Regenerate golden matrices only after independent checks. Set the environment variable `UPDATE_QR_GOLDENS` to `1` for a single run of `node tests/unit/run.js`. The update checks every matrix and reserved-cell mask against the reference encoder. Inspect the diff and rerun the suite with the variable unset.

## Useful reports

Camera and print results are particularly helpful. Provide synthetic data, phone model, scanning software, printed dimensions, lighting and distance. Replace private URLs and company logos with public reproductions.

## Releases

Maintainers can follow the [publishing and verification steps](docs/publishing.md) to link npm releases to their Git commits.
