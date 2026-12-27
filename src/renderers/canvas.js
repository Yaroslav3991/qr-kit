// src/renderers/canvas.js
// Pure canvas rendering adapter. Draws a QR model onto any HTMLCanvasElement.
// No DOM creation, no side effects — the caller owns the canvas.

import { moduleRadius } from './shape.js';
import { renderLayout } from '../core/layout.js';

/**
 * Renders a QR model onto an existing canvas element.
 *
 * By separating rendering from canvas creation the caller can:
 *  - reuse an existing canvas (avoids DOM churn in animations)
 *  - use OffscreenCanvas in a Web Worker
 *  - set their own canvas dimensions before calling
 *
 * @param {import('../core/encoder.js').QRModel} model
 * @param {HTMLCanvasElement|OffscreenCanvas} canvas
 * @param {object} [opts]
 * @param {number} [opts.size=256]        - Target outer size in pixels.
 * @param {number} [opts.margin]       - Quiet-zone padding in pixels.
 * @param {string} [opts.fg='#000']       - Dark module colour.
 * @param {string} [opts.bg='#fff']       - Background colour.
 * @param {number} [opts.scale=1]         - Device pixel ratio / export scale.
 * @param {string} [opts.fnColor=null]    - Optional separate colour for function modules.
 *                                          If null, fg is used for all dark modules.
 */
export function renderQrToCanvas(
  model,
  canvas,
  {
    size = 256,
    margin,
    quietZoneModules,
    rounded = false,
    fg = '#000',
    bg = '#fff',
    scale = 1,
    fnColor = null,
  } = {},
) {
  const { outer, moduleSize, quietLeft, quietTop } = renderLayout(model, {
    size,
    margin,
    quietZoneModules,
  });
  const { modules, functionMask, size: n } = model;

  if (!Number.isFinite(scale) || scale <= 0 || moduleSize * scale < 1)
    throw new RangeError('Invalid canvas scale');
  const w = Math.round(outer * scale);
  canvas.width = w;
  canvas.height = w;

  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.scale(scale, scale);

  // Background
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, outer, outer);

  const ms = moduleSize;

  for (let i = 0; i < modules.length; i++) {
    if (!modules[i]) continue;
    const x = quietLeft + (i % n) * ms,
      y = quietTop + Math.floor(i / n) * ms;
    ctx.fillStyle = functionMask[i] && fnColor ? fnColor : fg;
    if (rounded && !functionMask[i]) {
      const r = moduleRadius(ms);
      ctx.beginPath();
      ctx.roundRect(x, y, ms, ms, r);
      ctx.fill();
    } else ctx.fillRect(x, y, ms, ms);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0); // reset scale
}

/**
 * Creates a new canvas, renders the QR model onto it, and returns it.
 * Convenience wrapper around renderQrToCanvas.
 *
 * @param {import('../core/encoder.js').QRModel} model
 * @param {object} [opts] - Same options as renderQrToCanvas.
 * @returns {HTMLCanvasElement}
 */
export function makeQrCanvas(model, opts = {}) {
  const canvas = document.createElement('canvas');
  renderQrToCanvas(model, canvas, opts);
  return canvas;
}
