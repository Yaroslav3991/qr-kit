# Migrating from qr-kit 2.x to 3.0

The published module uses ESM. Upgrade the imports before updating any stored SVG snapshots.

| Used in 2.x | Import in 3.0 |
| --- | --- |
| `import QRCodeGenerator from 'qr-kit'` | `import QRCodeGenerator from 'qr-kit/react'` |
| `import { useQrCode, useQrWorker } from 'qr-kit'` | `import { useQrCode, useQrWorker } from 'qr-kit/react'` |
| `import { makeQr, makeQrSvgString } from 'qr-kit'` | Same import, or use `qr-kit/core` |
| `qr-kit/utils/logo` | Still supported. New code can use `qr-kit/logo` |
| `qr-kit/utils/pdf`, `qr-kit/utils/raster`, `qr-kit/utils/jpegQr`, `qr-kit/utils/poster` | Still supported. Combined entry at `qr-kit/browser` |

All 12 previously exported subpaths remain available. Imports of repository files outside the package export map are unsupported. The React adapter accepts a ref to the SVG. Use `fallbackToL={false}` to reject an input that exceeds M. The default still allows a retry at L. The callback runs after a committed client render. The SVG exposes the actual level in `data-ecc`. Use `renderError={error => <p role="alert">{error.message}</p>}` for custom output.

## Check stored images and print templates

- The encoder still defaults to M, maximum version 6. It accepts UTF-8 byte mode, L, M, Q or H and integer versions 1–12. `qrCapacity()` returns 106 bytes. Check `QrInputTooLongError.maxBytes` on overflow. Malformed UTF-16 is encoded with the replacement character.
- Mask scoring now includes the written format and version information. The pattern can change for an identical message. Verify decoded bytes before accepting new snapshots.
- Renderers default to a quiet zone of four modules. Set `margin` explicitly for a pixel minimum. If both options are supplied, both minima apply. Impossible geometry throws a RangeError. The low-level `computeLayout` function still accepts explicit pixel geometry.
- Rounded styles preserve square function cells. Use `fnColor` to color them in SVG, React, Canvas and logo output. The logo renderer still accepts `fnFg`. A custom `logoSize` counts the image only. Both padding edges count towards the area limit. To check an actual image use `fitQrLogo` with a decoder.
- PDF `page` and `qr` coordinates are now honored. Units are points from the lower left. Invalid or out-of-page boxes throw. Pass an empty title to remove the default label. Non-ASCII labels are rasterized. Test any print workflow that relies on text extraction.

## Check compact URLs

`buildQrLink` takes an absolute base URL. Existing query fields and fragments survive, and Base64 is escaped as a query parameter. Read it with `new URL(fullUrl).searchParams.get(paramName)` before Base64 decoding. Use `removeProtocol: false` to keep the scheme on the encoded link. The playground selects this by default. The library retains the 2.x default of stripping it.

When a link cannot fit, the result has an empty `qrUrl` and a nonempty `error`. Always check this before calling `makeQr`. The overflow strategy can shorten or drop only the specified field. Check `trimmed` and `removed` before using the result. Additional sharing parameters stay on `fullUrl`.

## Validate downloads and image placement

- Browser download helpers accept optional `verification` with an expected string, an injected byte decoder and a PDF renderer for PDF output. The standalone playground enables verification automatically. Server-side model generation and raw byte builders remain independent of decoders.
- Out-of-range module access, empty raster dimensions, clipped posters, missing PDF images and overflowing PDF content now fail explicitly. Pass a smaller QR position and size when composing on a small template.
- Use `getLogoConstraints(model, {size, quietZoneModules})` to calculate the same limits as a custom renderer. The positional call still works. Default maximum area including padding is 4% for L, 6% for M, 8% for Q and 10% for H. These are starting bounds for verification.
- Q and H overflow at their requested level. The React M-to-L fallback is unchanged. All four levels use exact UTF-8 byte limits. The root TypeScript declarations can be loaded without the DOM library.
