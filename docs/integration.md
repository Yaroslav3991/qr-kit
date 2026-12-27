# Integrating qr-kit

Install with `npm install qr-kit@3`. The package uses ES modules and ships TypeScript declarations. The core has no required runtime dependencies. Choose the smallest entry point that fits your application.

| Import | Use it for | Requirements |
| --- | --- | --- |
| `qr-kit/core` | QR matrices, SVG, byte budgets and links | No DOM, works on the server |
| `qr-kit` | Core plus Canvas and logo helpers | Supply a canvas to `renderQrToCanvas` or use `makeQrCanvas` in the browser |
| `qr-kit/react` | Default `QRCodeGenerator` export, `useQrCode`, `useQrWorker` | React 17+ as an optional peer |
| `qr-kit/logo` | SVG logos and size fitting | Supply embedded artwork and a verifier for fitting |
| `qr-kit/browser` | File exports, PDF, posters and verification | Browser APIs, plus a decoder if you enable verification |

## Generate an SVG

```js
import { makeQr, makeQrSvgString } from 'qr-kit/core'

const model = makeQr('https://example.org')
const svg = makeQrSvgString(model, { size: 512, title: 'Visit example.org' })
```

Write the string to a file on the server or set an image source to `'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)`. For PNG and PDF helpers, pass a live SVG element or parse the generated SVG with `DOMParser`. A QR model contains two flat arrays indexed by `y * model.size + x`. Treat both as read-only.

## Render in React

```jsx
import QRCodeGenerator from 'qr-kit/react'

export function Ticket({ url }) {
  return (
    <QRCodeGenerator
      value={url}
      maxVersion={12}
      fallbackToL={false}
      renderError={error => <p role="alert">{error.message}</p>}
    />
  )
}
```

Use a ref to access the SVG element after mounting. In React, the component and `useQrCode` can retry an overflowing M request at L by default. Set `fallbackToL={false}` to reject it, or read `data-ecc` for the actual level. Explicit Q and H stay at the requested level. For rendering without hooks in a server component, use `qr-kit/core`.

## Keep the link within budget

`makeQr` uses UTF-8 byte mode, versions 1–12 and error correction L, M, Q or H. With the defaults of M and maximum version 6, the budget is **106 bytes**. `buildQrLink` defaults to **134 bytes** (version 6, L). Pass the same settings through `qrCapacity` to keep the URL and encoder in sync.

```js
import { buildQrLink, makeQr, qrCapacity } from 'qr-kit/core'

const options = { eccLevel: 'M', maxVersion: 6 }
const link = buildQrLink({
  baseUrl: 'https://example.org/ticket',
  payload: { id: 42 },
  qrBudgetBytes: qrCapacity(options),
  strategy: 'error',
  removeProtocol: false
})
if (link.error) throw new Error(link.error)
const model = makeQr(link.qrUrl, options)
```

Use `utf8ByteLen(text)` to count bytes. The link builder strips the scheme from its compact URL by default. The example preserves it. Only permit `trim` or `drop` on an expendable field named by `trimKey`. Check `trimmed` and `removed` before use. Verify the exact `qrUrl` you encoded. The original `fullUrl` may differ. Keep secrets out of URLs and Base64 payloads.

## Fit a logo and verify a PNG

The [playground](https://yaroslav3991.github.io/qr-kit/) checks downloads automatically. Application code opts in by supplying `verification`. In a browser app, install `jsqr` with `npm install jsqr`. The decoder below returns the original bytes. Comparing these bytes avoids differences in text decoding.

Save this module as `branded.js`. Call `saveBadge('https://example.org', '/logo.png')` from a click handler with your own same-origin logo. A PNG or JPEG data URL also works.

```js
import jsQR from 'jsqr'
import { makeQr } from 'qr-kit/core'
import { fitQrLogo, loadLogoAsDataUrl } from 'qr-kit/logo'
import { downloadQrPng, QrExportError, verifyQrExport } from 'qr-kit/browser'

export async function saveBadge(value, logoUrl, signal) {
  const model = makeQr(value, { eccLevel: 'H', maxVersion: 12 })
  const logo = await loadLogoAsDataUrl(logoUrl, { signal })
  const image = new Image()
  image.src = logo
  await image.decode()

  const verification = {
    value,
    signal,
    decode: ({ data, width, height }) => jsQR(data, width, height)?.binaryData
  }
  const fit = await fitQrLogo(model, logo, {
    size: 512,
    minLogoSize: 8,
    signal,
    async verify(svg) {
      const file = new Blob([svg], { type: 'image/svg+xml' })
      try {
        await verifyQrExport(file, verification)
        return true
      } catch (error) {
        if (error instanceof QrExportError) return false
        throw error
      }
    }
  })

  const svgEl = new DOMParser().parseFromString(fit.svg, 'image/svg+xml').documentElement
  await downloadQrPng(svgEl, { fileName: 'badge.png', scale: 1, verification })
  return fit
}
```

`fitQrLogo` tries sizes in descending order. It returns the first passing SVG along with `logoSize`, `logoPadding`, `coverageFraction` and `attempts`. Run it again when the input, artwork, colors or size change. Pass an `AbortController` signal to cancel a stale search. A visible logo and successful scan are separate checks. Inspect the artwork, especially when alignment patterns cross the center.

The PNG helper reopens the completed file before download. For custom SVG, PNG, JPEG or WebP output, `await verifyQrExport(blob, verification)` returns the same Blob on success. Pass that result to `downloadBlob` if you want to save it. A direct call to `downloadBlob` skips verification.

## Verify a finished PDF

For a browser app using PDF.js, run `npm install jsqr pdfjs-dist@5.4.624`. Copy `node_modules/pdfjs-dist/build/pdf.worker.min.mjs` into the app's public directory and serve it at `/pdf.worker.min.mjs`. Adjust the URL for a subdirectory deployment. Keep the worker and library on the same version.

Call `saveTicket('https://example.org')` from a click handler. This example renders the single page from the actual PDF bytes at 144 dpi. The PDF coordinates are points measured from the bottom left. There are 72 points per inch.

```js
import jsQR from 'jsqr'
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import { makeQr, makeQrSvgString } from 'qr-kit/core'
import { downloadQrPdf } from 'qr-kit/browser'

GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'

async function renderPdf(file, signal) {
  signal?.throwIfAborted()
  const task = getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  try {
    const pdf = await task.promise
    const page = await pdf.getPage(1)
    const viewport = page.getViewport({ scale: 2 })
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(viewport.width)
    canvas.height = Math.ceil(viewport.height)
    signal?.throwIfAborted()
    await page.render({ canvas, viewport }).promise
    return canvas
  } finally {
    await task.destroy()
  }
}

export async function saveTicket(value, signal) {
  const svg = makeQrSvgString(makeQr(value, { maxVersion: 12 }), { size: 512 })
  const svgEl = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement
  await downloadQrPdf({
    svgEl,
    fileName: 'ticket.pdf',
    page: { width: 420, height: 600 },
    qr: { x: 110, y: 190, size: 200 },
    title: 'Scan to open',
    verification: {
      value,
      signal,
      decode: ({ data, width, height }) => jsQR(data, width, height)?.binaryData,
      renderPdf
    }
  })
}
```

For a logo, use the SVG element made from `fit.svg` in the PNG recipe instead. For larger sheets, the [playground PDF reader](https://github.com/Yaroslav3991/qr-kit/blob/main/playground/src/pdf-reader.js) renders only the requested region. A successful digital check still needs a printed proof tested with the intended devices.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Missing default export from `qr-kit` | Import `QRCodeGenerator` from `qr-kit/react` in v3. Install React in the host project. |
| `QrInputTooLongError` | Compare `error.byteLength` and `error.maxBytes`. Shorten the input or raise `maxVersion` up to 12. |
| `RangeError` during rendering | Increase output size. Renderers use a four-module quiet zone by default. An explicit pixel `margin` replaces that default unless you also set `quietZoneModules`. |
| `QrLogoFitError` | No size passed. Inspect `error.attempts`, check contrast, try larger output or remove the logo and recheck. |
| `QrExportError` | Check the expected string and decoder bytes. Increase the QR box on the page. Keep downloads blocked on failure. |
| PDF verification fails with `TypeError` | Provide `renderPdf(file, signal)` returning a populated canvas. Check the worker URL and MIME type. |
| `document is not defined` | Keep browser helpers inside client event handlers. Generate the server SVG using the core entry. |
| Worker fails to load | Check that the bundler resolves module worker URLs. For the esbuild layout see the [worker test](https://github.com/Yaroslav3991/qr-kit/blob/main/tests/browser/react.spec.cjs), or use `useQrCode` directly. |

See the [migration guide](https://github.com/Yaroslav3991/qr-kit/blob/main/MIGRATION.md), [scan results and limitations](https://github.com/Yaroslav3991/qr-kit/blob/main/docs/scan-tests.md) and [full machine-readable API reference](https://yaroslav3991.github.io/qr-kit/llms-full.txt).
