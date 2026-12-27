# QR playground

Open [index.html](index.html) directly. Fonts, decoders, PDF.js, styles and code are embedded. The editor works offline. External project and documentation links are optional.

- Enter text or open **Link Builder**. The builder shows the full and compact URLs and the UTF-8 size of each. Review any shortened or removed field, then choose **Use in QR**.
- Choose **Try a sample logo** to see automatic fitting without an upload, or compare all four styles. For **Logo**, upload a local PNG or JPEG up to 2 MB. The editor checks decreasing sizes. Select the second decoder to require both jsQR and ZXing.
- Review the original, reduced and blurred scans. The original scan enables the export button. Every completed file is checked again before download. The smaller simulations are advisory. Always scan a physical proof at its intended size.
- Choose SVG, PNG, JPEG or PDF. **PDF layout** controls sheet size, QR size, X from the left, Y from the bottom, title and organization. Units are points. The diagram previews placement. The PDF button uses the same validated settings.
- Copy JavaScript or React code for the current appearance. The logo preview abbreviates the image data. The clipboard includes the entire image. Refit the logo if the content or rendering parameters change.

## Share a design

Select **Share** above the verified preview. The link opens the hosted playground even if you copied it from an offline file. It contains the style, colors, size, error correction, quiet zone, format and logo reader selection. PDF links also carry the sheet and QR box dimensions. Custom artwork is replaced by the built-in sample. The editor recalculates the fit and runs the scan again.

Every time the dialog opens, **Include my QR text or URL** is off. If enabled, the text (including query parameters and any encoded payload) is readable in the URL fragment and may be stored in browser history. Keep secrets out of shared links. No uploaded artwork, file name, separate Link Builder fields, PDF title or organization is included. **Reset** removes the shared configuration. Example: [open the logo preset](https://yaroslav3991.github.io/qr-kit/#qr=1&style=Logo&size=512&ecc=H&fg=%23162140&accent=%23234be3&bg=%23ffffff&margin=4&format=PNG&dual=1).

A GitHub star link appears after a verified download. It is optional and opens the repository without changing your account.

## Development

From the repository root, run `npm ci` and `npm run build`. Edit `src/`, then rebuild. The demo uses the package's own entry points. Run `npm run test:browser` for the interaction tests. To distribute an offline copy, use the generated HTML alone.

The label near the QR refers to rasterization of the displayed SVG. Compression, printer settings, real camera optics, and scanning software may change results. See [the decoding tests](../docs/scan-tests.md).

The PDF reader loads on demand from compressed data in the same HTML file. The QR crop is rendered at 144 dpi, capped at 2048 pixels for oversized sheets. A failed check blocks download. Increase the print size, reduce the content or improve contrast. Explicit Q and H requests keep their chosen level.
