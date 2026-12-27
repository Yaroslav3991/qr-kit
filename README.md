<div align="center">

# 🎯 qr-kit

**Generate a QR code in JavaScript or React. Check the exported file before printing.**

[![npm version](https://img.shields.io/npm/v/qr-kit?color=234be3)](https://www.npmjs.com/package/qr-kit)
[![CI](https://github.com/Yaroslav3991/qr-kit/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Yaroslav3991/qr-kit/actions/workflows/ci.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-35405c)](https://github.com/Yaroslav3991/qr-kit/blob/main/LICENSE)

**[🛝 Open the playground](https://yaroslav3991.github.io/qr-kit/)** · **[📥 Offline v3.0.2](https://github.com/Yaroslav3991/qr-kit/releases/download/v3.0.2/qr-kit-3.0.2-playground.html)** · **[🔄 Upgrade from 2.x](https://github.com/Yaroslav3991/qr-kit/blob/main/MIGRATION.md)** · **[🧪 Scan tests](https://github.com/Yaroslav3991/qr-kit/blob/main/docs/scan-tests.md)**

<a href="https://yaroslav3991.github.io/qr-kit/"><img src="https://raw.githubusercontent.com/Yaroslav3991/qr-kit/main/docs/qr-kit-3.png" width="600" alt="qr-kit 3.0 — QR codes for JavaScript and React. Scan or click to open the playground." /></a>

*The core runs on the server and in the browser with zero runtime dependencies. TypeScript declarations are included. React and scan engines are optional.*

</div>

---

[Try a sample logo with two readers](https://yaroslav3991.github.io/qr-kit/#qr=1&style=Logo&size=512&ecc=H&fg=%23162140&accent=%23234be3&bg=%23ffffff&margin=4&format=PNG&dual=1) or use your own. The playground fits the logo, reopens the finished SVG, PNG, JPEG or PDF and checks the decoded bytes before download. Everything runs locally. In your app, [opt into verification](https://github.com/Yaroslav3991/qr-kit/blob/main/docs/integration.md#fit-a-logo-and-verify-a-png) with your preferred decoder.

## 🚀 Quick start

### Install

```sh
npm install qr-kit@3
```

**Upgrading from 2.x?** Import the component and hooks from `qr-kit/react`. See the [migration guide](https://github.com/Yaroslav3991/qr-kit/blob/main/MIGRATION.md) for changes to spacing, masks and PDF placement.

### JavaScript

```js
import { makeQr, makeQrSvgString } from 'qr-kit/core'

const svg = makeQrSvgString(makeQr('https://example.org'))
```

For custom colors, output size and capacity, use the same imports.

```js
const model = makeQr('https://example.org', { eccLevel: 'M', maxVersion: 12 })
const customSvg = makeQrSvgString(model, {
  size: 512, quietZoneModules: 4, fg: '#162140', fnColor: '#234be3'
})
```

The encoder returns a flat matrix and a function mask. Each is a `Uint8Array` indexed by `y * model.size + x`. Treat both arrays as read-only. The SVG functions run on a server or in a browser. The package has no required runtime dependencies.

[Node.js, Next.js, React, Vue and Svelte examples](https://github.com/Yaroslav3991/qr-kit/tree/main/examples) · [Recipes and troubleshooting](https://github.com/Yaroslav3991/qr-kit/blob/main/docs/integration.md)

### React

```jsx
import QRCodeGenerator from 'qr-kit/react'

export function Ticket({ url }) {
  return <QRCodeGenerator value={url} size={320} maxVersion={12}
    fnColor="#234be3" rounded fallbackToL={false}
    renderError={error => <p role="alert">{error.message}</p>} />
}
```

The component forwards a ref to its SVG. React retries at L by default when an M input overflows. Set `fallbackToL={false}` to keep the selected level. Inspect `data-ecc` or subscribe with `onEccFallback`.

---

## 🎮 Playground

<div align="center">
<a href="https://yaroslav3991.github.io/qr-kit/">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Yaroslav3991/qr-kit/main/docs/playground-dark.webp">
<img alt="Style controls, live preview, code sample and scan checks for the original, small and blurred QR code" src="https://raw.githubusercontent.com/Yaroslav3991/qr-kit/main/docs/playground.webp">
</picture>
</a>
</div>

Select **Try a sample logo** to fit a built-in design. Use **Compare** to see styles side by side.

**Share** creates a design link. QR text is opt-in and the link is readable by its recipients. Uploaded images, Link Builder drafts and PDF labels stay out of the link.

**Link Builder** keeps URLs within your byte budget. **PDF layout** positions the code on a sheet.

To use the same controls offline, download the [offline HTML](https://github.com/Yaroslav3991/qr-kit/releases/download/v3.0.2/qr-kit-3.0.2-playground.html) and open it in your browser.

In the [release tests](https://github.com/Yaroslav3991/qr-kit/blob/main/docs/release-3.0.md), OpenCV read **64 of 64 exported files** across four browsers, four error correction levels and four formats. Check a printed sample with your target devices before a production run.

**Can one pixel change the result?** On two 256 × 256 PNGs, jsQR read both designs and ZXing JS read only the one with a 28 px logo. [Download the originals and reproduce the test](https://github.com/Yaroslav3991/qr-kit/tree/main/docs/one-pixel).

---

## 📚 Pick an entry point

| Entry point | What it provides |
| --- | --- |
| `qr-kit/core` | Encoder, QR capacity, layout, SVG paths and strings, URL helpers |
| `qr-kit` | Core, Canvas rendering and logo helpers |
| `qr-kit/logo` | Logo constraints, SVG composition and asynchronous size fitting |
| `qr-kit/react` | QRCodeGenerator, useQrCode, useQrWorker. Requires React 17 or newer |
| `qr-kit/browser` | PNG, JPEG, PDF, printable templates and image downloads |

Every public entry has TypeScript declarations. The worker hook needs a bundler that resolves a module worker URL relative to the hook.

---

## 📏 How much text fits?

qr-kit supports UTF-8 byte mode, versions 1–12 and correction levels L, M, Q and H. The encoder defaults to M and maximum version 6. The playground allows version 12.

| Maximum version | L | M | Q | H |
| --- | ---: | ---: | ---: | ---: |
| 1 | 17 | 14 | 11 | 7 |
| 6 | 134 | 106 | 74 | 58 |
| 12 | 367 | 287 | 203 | 155 |

Values are payload bytes. Higher correction levels leave less room for content. Only an M request can retry at L in React. Q and H never silently downgrade.

Use `qrCapacity({ eccLevel, maxVersion })` and `utf8ByteLen(text)` for the live budget. Overflow throws `QrInputTooLongError` with the actual and maximum byte counts.

---

## 🔗 Build a link

Pass the same options to `qrCapacity` and `makeQr`. The link helper defaults to 134 bytes (version 6, L) and the encoder to 106 bytes (version 6, M). Sharing the budget avoids a link that fits one limit but exceeds the other.

```js
import { buildQrLink, makeQr, qrCapacity } from 'qr-kit/core'

const options = { eccLevel: 'M', maxVersion: 6 }
const link = buildQrLink({
  baseUrl: 'https://example.org/join?lang=en#offer',
  payload: { id: 42, message: 'Welcome' },
  qrBudgetBytes: qrCapacity(options),
  trimKey: 'message', strategy: 'trim', removeProtocol: false
})
if (link.error) throw new Error(link.error)
const model = makeQr(link.qrUrl, options)
```

Use `fullUrl` to share the original. The QR link can shorten or remove the named field. Check `trimmed` and `removed` before use. Base64 is readable, so keep sensitive data out of the payload.

---

## 🎨 Fit a logo

Choose **Logo** in the playground, then upload a PNG or JPEG. The editor decreases the logo size until jsQR returns the original bytes. Select **Also require ZXing** to require a second reader. Changing the input cancels the previous search. The copied example contains the selected size and image data.

Library users supply the reader. The [working browser recipe](https://github.com/Yaroslav3991/qr-kit/blob/main/examples/verified-logo.js) uses `jsqr`. It renders every candidate, decodes it and compares the bytes. Re-run the check whenever content, colors, dimensions or artwork change.

```js
// Copy examples/verified-logo.js into your project first.
import { verifiedLogo } from './examples/verified-logo.js'

const result = await verifiedLogo('https://example.org', logoDataUrl, signal)
console.log(result.logoSize, result.attempts, result.coverageFraction)
```

`fitQrLogo` returns the first successful candidate in descending order. It throws `QrLogoFitError` if none qualify. The area limit includes the background padding. A readable sample on screen still needs a phone test on the intended print.

---

## 🧪 Check the final file before saving it

The [playground](https://yaroslav3991.github.io/qr-kit/) reopens SVG, PNG and JPEG files and renders the QR region from the completed PDF. It downloads the same Blob only after matching the original bytes. The UI also supports a second reader for logos.

In an application, pass a `verification` option to the browser download helpers or call `verifyQrExport` yourself. The application chooses its decoder. Install the optional decoder for this example with `npm install jsqr`.

```js
import jsQR from 'jsqr'
import { downloadQrJpeg } from 'qr-kit/browser'

const value = 'https://example.org/qr-kit'
await downloadQrJpeg({
  value, eccLevel: 'H', size: 512,
  verification: {
    value,
    decode: ({ data, width, height }) => jsQR(data, width, height)?.binaryData
  }
})
```

A byte mismatch rejects with `QrExportError` and prevents the download. Invalid image data, decoder errors and cancellation also prevent download. A PDF requires a `renderPdf(blob, signal)` callback that renders the page or relevant region into an HTML canvas. See the [PDF.js integration](https://github.com/Yaroslav3991/qr-kit/blob/main/playground/src/pdf-reader.js) and [export pipeline](https://github.com/Yaroslav3991/qr-kit/blob/main/playground/src/export.js). Omit `verification` to keep the existing unverified download behavior. Raw byte builders return their data without downloading.

---

## 🔥 Examples

[Setup and usage for every framework](https://github.com/Yaroslav3991/qr-kit/tree/main/examples) · [Verify a PNG with a logo](https://github.com/Yaroslav3991/qr-kit/blob/main/docs/integration.md#fit-a-logo-and-verify-a-png) · [Verify a PDF](https://github.com/Yaroslav3991/qr-kit/blob/main/docs/integration.md#verify-a-finished-pdf)

- [Server-side SVG](https://github.com/Yaroslav3991/qr-kit/blob/main/examples/server.mjs) writes the SVG to stdout.
- [React print card](https://github.com/Yaroslav3991/qr-kit/blob/main/examples/PrintCard.jsx) exports a 420 × 600 pt PDF from the current SVG.
- [Next.js App Router](https://github.com/Yaroslav3991/qr-kit/blob/main/examples/NextQr.tsx) renders inline SVG in a Server Component.
- [Svelte 5 image](https://github.com/Yaroslav3991/qr-kit/blob/main/examples/QrCode.svelte) updates when the input changes.
- [Vue 3 image](https://github.com/Yaroslav3991/qr-kit/blob/main/examples/QrImage.vue) uses the same core without React.
- [Playground sources](https://github.com/Yaroslav3991/qr-kit/tree/main/playground/src/) show browser downloads, simulations and the optional second decoder.

For PDF layout, specify `page: { width, height }` and `qr: { x, y, size }` in points, measured from the bottom left. There are 72 points per inch. The [playground](https://github.com/Yaroslav3991/qr-kit/blob/main/playground/README.md) supports A4, A5, Letter and custom sheets.

---

## 🤖 Documentation for coding assistants

Use [llms.txt](https://yaroslav3991.github.io/qr-kit/llms.txt) for a short index or [llms-full.txt](https://yaroslav3991.github.io/qr-kit/llms-full.txt) for recipes, source examples and the TypeScript signatures of all 17 import paths. Both files are generated from this repository and checked in CI.

---

## 🛠️ Development

[Find a good first issue](https://github.com/Yaroslav3991/qr-kit/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) or [report a problem](https://github.com/Yaroslav3991/qr-kit/issues/new/choose). For scanner differences, attach the original file with a synthetic URL and name the device or reader.

Use Node 22.15+ and npm. Run `npm ci`, install the test browsers listed in [contributing](https://github.com/Yaroslav3991/qr-kit/blob/main/CONTRIBUTING.md), then run `npm run check`. See [contributing](https://github.com/Yaroslav3991/qr-kit/blob/main/CONTRIBUTING.md) for the individual tests, [architecture](https://github.com/Yaroslav3991/qr-kit/blob/main/DECISIONS.md) for the module boundaries and [changelog](https://github.com/Yaroslav3991/qr-kit/blob/main/CHANGELOG.md) for release history.

---

## 📝 License

[MIT](https://github.com/Yaroslav3991/qr-kit/blob/main/LICENSE) © [Yaroslav3991](https://github.com/Yaroslav3991)
