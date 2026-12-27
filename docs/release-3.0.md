# qr-kit 3.0 release review

Pre-release checks for 3.0.0 ran on Windows with Node 22.22.2. See the [release](https://github.com/Yaroslav3991/qr-kit/releases/tag/v3.0.0) for the downloadable package and standalone playground.

## Architecture

Two independent reviews covered the encoder, public types, React and workers, then the browser editor, file exports and PDF writer. The original 2.x public paths remain covered by consumer tests. React has its own entry point. Matrix generation, fitting and browser actions are separate. Decoder injection keeps the encoder usable in a server process without the browser, React or scan engines.

| Review finding | Resolution | Regression coverage |
| --- | --- | --- |
| PDF coordinates in exponential notation could suppress the entire QR | Normalize page and box coordinates to six decimals in both PDF builders | Use X of 0.0000001, inspect the PDF transform and scan the rendered page |
| A background-only poster or zero-size raster could report success | Validate scale, bounds and pixel geometry before export | Browser API tests for zero scale, zero size and out-of-bounds placement |
| Extra PDF images could be clipped or lost, and Cyrillic captions were corrupted | Reserve space, reject missing assets, use the shared label renderer | Invalid source, insufficient space and a Cyrillic caption |
| Opening the PDF panel could re-enable a pending download | Shared busy flag plus current content and layout revision checks | Delayed PNG export while opening the panel and editing the payload |
| A valid preview could mask a bad export | Reopen each Blob and compare its decoded bytes before download | Inject a PNG for a different payload and a 5 pt PDF box, then retry |
| Server-only TypeScript compilation required browser globals | Resolve browser types conditionally in root declarations | Strict ES2022 TypeScript without DOM in both resolution modes |
| Invalid coordinates could index the next matrix row | Use a checked module index for both data and function cells | Invalid, fractional and negative indices |
| Invalid XML characters broke SVG labels | Replace XML-forbidden code points before escaping | Controls, unpaired surrogates and supplementary characters |
| Logo constraints ignored custom quiet zones and pre-cancelled data URLs | Share render geometry, accept an options object and respect cancellation | Q/H geometry and AbortSignal tests |

## Correction levels

All four levels share version selection, number of blocks and parity data. Short blocks precede longer ones. Explicit Q and H survive the React adapter and module worker. Only M can retry at L. See [the migration guide](../MIGRATION.md) for the breaking imports and layout changes.

## Local acceptance

| Check | Result |
| --- | --- |
| Unit, property, golden and API tests | 129 passed |
| Reference encoder across supported input lengths | 1,012 matches for version, matrix and function cells |
| Interoperability | 192 exact byte matches with both readers, 48 overflow cases |
| Installed package | 28 checks including SSR, ESM, bundling and TypeScript |
| Chrome 159, Edge 159, Firefox 162, WebKit 27.2 | 22 scenarios per browser, 88 total |
| Downloaded files | OpenCV recovered all 64 expected URLs across four levels, formats and browsers |

Tests run headlessly. Layouts cover 320–1440 CSS pixels. A separate touch scenario checks a 390 px viewport, H, a logo, multilingual content and a completed JPEG. WebKit on Windows is engine coverage. Physical iPhone, Android, Safari on Apple hardware and printed proofs still need device testing.

## Known limits

- For one synthetic logo, 144 of 144 cases fit using jsQR. Requiring both readers found 138 acceptable sizes. The six rejected cases are listed in [scan tests](scan-tests.md). Do not silently fall back to an unchecked file.
- The demo verifies every download. Package users provide a verifier to opt in. A PDF verifier must render the encoded PDF. The demo includes compressed PDF.js code and loads it on demand.
- The logo renderer expects valid embedded artwork. A payload scan alone cannot prove that the intended logo was visible. The editor decodes PNG and JPEG uploads before use.
- The worker hook needs a bundler that handles module worker URLs. For an esbuild application served at `/react/app.js`, bundle `qr-kit/worker/qr.worker` separately at `/worker/qr.worker.js`. The [browser test](../tests/browser/react.spec.cjs) exercises this arrangement.
- PDF captions outside ASCII are images. Text search and selection for those captions are unavailable.
- See the [CI runs](https://github.com/Yaroslav3991/qr-kit/actions/workflows/ci.yml) for Linux results.

## Reproduce

Follow [the development setup](../CONTRIBUTING.md) and run `npm run check`, then `npm run test:files` and `npm run size`. The package tests install a fresh tarball. Saved-file testing uses Poppler for the entire PDF page, resvg for SVG and OpenCV for independent decoding. The source archive contains source, tests, lockfile and the offline playground.
