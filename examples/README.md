# Add qr-kit to your app

Install in the app where you want to render a code.

```sh
npm install qr-kit@3
```

Pick one file below. Copy it into your project and use the sample call next to it. Each file imports public package paths. The core runs on the server and in the browser. React is optional.

| Environment | Copy this file | Result |
| --- | --- | --- |
| Node.js | [server.mjs](server.mjs) | SVG on standard output |
| Next.js App Router | [NextQr.tsx](NextQr.tsx) | Server-rendered, inline SVG |
| React | [PrintCard.jsx](PrintCard.jsx) | SVG with a PDF download button |
| Vue 3 | [QrImage.vue](QrImage.vue) | Reactive image |
| Svelte 5 | [QrCode.svelte](QrCode.svelte) | Reactive image |
| Browser with a decoder | [verified-logo.js](verified-logo.js) | SVG with a logo fitted using jsQR |

## Node.js

Run the copied file from the folder containing it. The command writes an SVG to standard output. Overflow prints the byte counts to standard error and exits with status 1.

```sh
node server.mjs "https://example.org/tickets/42" > ticket.svg
```

For an existing ESM project, the two essential calls are `makeQr` and `makeQrSvgString`.

```js
import { makeQr, makeQrSvgString } from 'qr-kit/core'

const svg = makeQrSvgString(makeQr('https://example.org/tickets/42'))
```

## Next.js App Router

Place `NextQr.tsx` beside `app/page.tsx`. This example creates a path from the QR matrix on the server. It needs no DOM, hooks or raw HTML insertion. Keep the import on the server to avoid shipping the encoder to the browser.

```tsx
// app/page.tsx
import NextQr from './NextQr'

export default function Page() {
  return <NextQr value="https://example.org/tickets/42" label="Open ticket 42" />
}
```

For an interactive PDF download in the App Router, render the React example below from your page. Its `'use client'` directive creates the client boundary. Pass a string across that boundary.

## React

Copy `PrintCard.jsx` next to the component that uses it. The component uses the React adapter from `qr-kit/react` and passes the rendered SVG to `downloadQrPdf` from `qr-kit/browser`. The button waits for the SVG and stays disabled while saving.

```jsx
import PrintCard from './PrintCard.jsx'

export default function App() {
  return <PrintCard value="https://example.org/tickets/42" />
}
```

This example exports a custom 420 × 600 point PDF. Its download is unverified. To check a finished PDF, supply a decoder and a PDF rendering callback as described in the [integration guide](../docs/integration.md).

## Vue 3

Copy `QrImage.vue` next to `App.vue`. A computed value rebuilds the image when the input changes.

```vue
<script setup>
import { ref } from 'vue'
import QrImage from './QrImage.vue'

const link = ref('https://example.org/tickets/42')
</script>

<template>
  <label>Ticket URL <input v-model="link" /></label>
  <QrImage :value="link" alt="Open the ticket" />
</template>
```

## Svelte 5

Copy `QrCode.svelte` next to your page or component. The image uses Svelte 5 runes and supports server rendering.

```svelte
<script>
  import QrCode from './QrCode.svelte'

  let link = $state('https://example.org/tickets/42')
</script>

<label>Ticket URL <input bind:value={link} /></label>
<QrCode value={link} alt="Open the ticket" />
```

The Vue and Svelte examples use an encoded SVG data URL in an image element. If your site's image policy blocks `data:` URLs, use inline SVG paths as in the Next.js example. Empty input hides the image. Oversize input shows an alert. These examples explicitly allow version 12 at level M, up to 287 UTF-8 bytes. The default encoder limit is 106 bytes at version 6 M.

## Fit a logo in a browser

Install `jsqr` alongside `qr-kit` with `npm install jsqr`. Copy `verified-logo.js` into your browser app. Pass the URL, a PNG or JPEG data URL and an optional abort signal. This recipe reads the SVG pixels with jsQR and compares the decoded bytes with your input.

```js
import { verifiedLogo } from './verified-logo.js'

export async function fitTicket(logoDataUrl, signal) {
  const result = await verifiedLogo('https://example.org/tickets/42', logoDataUrl, signal)
  return result.svg
}
```

Catch `QrLogoFitError` when no tested size works. Cancel an obsolete fit with `AbortController` when the input changes. Check the final exported file separately and test a physical proof before printing a batch.

## Run the example checks

From a repository checkout with Node 22.15+ and npm, install the separate test project and run it.

```sh
npm ci --prefix tests/examples --ignore-scripts
npm test --prefix tests/examples
```

This fixture tests the published `qr-kit@3.0.0` with pinned framework versions. It runs the Node CLI, checks Vue and Svelte output for valid, empty and oversize inputs, and builds a production Next.js page containing the Server Component and the React Client Component. Build output stays in `tests/examples/dist/`. These framework dependencies belong only to the test project.

For the browser PDF download and the logo recipe against the current checkout, follow [the browser test setup](../CONTRIBUTING.md) and run `npm run test:browser -- tests/browser/react.spec.cjs`.
