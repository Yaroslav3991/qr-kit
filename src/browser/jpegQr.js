import { saveOutput } from './download.js';
export { downloadBlob } from './download.js';
// src/browser/jpegQr.js
// Downloads a QR code as a JPEG file directly from the canvas — no fetch, no data: URLs.
// Uses the canvas renderer for pixel-identical output to QRCodeGenerator (SVG).

import { makeQr } from '../core/encoder.js';
import { renderQrToCanvas } from '../renderers/canvas.js';

/**
 * Renders a QR code to canvas and downloads it as a JPEG file.
 * Guaranteed pixel-identical layout to QRCodeGenerator (SVG) via shared computeLayout().
 *
 * @param {object}  opts
 * @param {string}  opts.value
 * @param {string}  [opts.fileName='qr.jpeg']
 * @param {number}  [opts.size=192]      - Outer canvas size in pixels.
 * @param {number}  [opts.margin]     - Minimum quiet-zone padding in pixels.
 * @param {string}  [opts.fg='#000']
 * @param {string}  [opts.bg='#fff']
 * @param {'L'|'M'|'Q'|'H'} [opts.eccLevel='L']
 * @param {number}  [opts.maxVersion=12]
 * @returns {Promise<void>}
 */
export async function downloadQrJpeg({
  value,
  fileName = 'qr.jpeg',
  verification,
  size = 192,
  margin,
  quietZoneModules,
  fnColor,
  rounded,
  fg = '#000',
  bg = '#fff',
  eccLevel = 'L',
  maxVersion = 12,
}) {
  const model = makeQr(value, { eccLevel, maxVersion });
  const canvas = document.createElement('canvas');
  renderQrToCanvas(model, canvas, { size, margin, quietZoneModules, fg, bg, fnColor, rounded });

  const blob = await new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('canvas.toBlob failed'))),
      'image/jpeg',
    ),
  );
  return saveOutput(blob, fileName, verification);
}
