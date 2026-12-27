import { renderLayout } from '../core/layout.js';
import { escapeXml as ea, makeQrPathSplit } from './svg.js';

export const LOGO_MAX_COVERAGE_ECC_M = 0.06;
export const LOGO_MAX_COVERAGE_ECC_L = 0.04;

export const LOGO_MAX_COVERAGE_ECC_Q = 0.08;
export const LOGO_MAX_COVERAGE_ECC_H = 0.1;
const maxArea = {
  L: LOGO_MAX_COVERAGE_ECC_L,
  M: LOGO_MAX_COVERAGE_ECC_M,
  Q: LOGO_MAX_COVERAGE_ECC_Q,
  H: LOGO_MAX_COVERAGE_ECC_H,
};
// Count the whole knockout, including its padding, against the area budget.
function geometry(model, options) {
  const layout = renderLayout(model, options);
  const { moduleSize } = layout;
  const {
    maxCoverage = maxArea[model.eccLevel],
    logoPadding = Math.max(1, Math.round(moduleSize * 0.25)),
  } = options;
  if (!Number.isFinite(maxCoverage) || maxCoverage <= 0 || maxCoverage > 1)
    throw new RangeError('maxCoverage must be in (0, 1]');
  if (!Number.isSafeInteger(logoPadding) || logoPadding < 0)
    throw new RangeError('Invalid logoPadding');
  const qrPx = model.size * moduleSize;
  const maxLogoSize = Math.floor(Math.sqrt(maxCoverage) * qrPx) - 2 * logoPadding;
  if (maxLogoSize < 1) throw new RangeError('Logo padding exceeds available area');
  return { ...layout, qrPx, maxLogoSize, logoPadding };
}
export function getLogoConstraints(model, size, margin, maxCoverage, logoPadding) {
  const g = geometry(
    model,
    size && typeof size === 'object' ? size : { size, margin, maxCoverage, logoPadding },
  );
  const paddedSize = g.maxLogoSize + g.logoPadding * 2;
  return { maxLogoSize: g.maxLogoSize, paddedSize, coverageFraction: (paddedSize / g.qrPx) ** 2 };
}

export function makeQrWithLogoSvg(model, logoDataUrl, options = {}) {
  if (
    typeof logoDataUrl !== 'string' ||
    !/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml)[;,]/i.test(logoDataUrl)
  )
    throw new TypeError('logoDataUrl must be an embedded image');
  const { outer, qrPx, moduleSize, quietLeft, quietTop, maxLogoSize, logoPadding } = geometry(
    model,
    options,
  );
  const {
    fg = '#000',
    bg = '#fff',
    fnColor,
    fnFg = fnColor ?? fg,
    logoBg = bg,
    logoRadius = 0,
    title = 'QR Code',
    logoSize = maxLogoSize,
  } = options;
  if (!Number.isSafeInteger(logoSize) || logoSize < 1 || logoSize > maxLogoSize)
    throw new RangeError('Invalid logoSize');
  const gridCentreX = quietLeft + qrPx / 2,
    gridCentreY = quietTop + qrPx / 2;
  const padded = logoSize + 2 * logoPadding;
  const logoX = gridCentreX - padded / 2;
  const logoY = gridCentreY - padded / 2;

  // Get separate paths: data modules below the logo, function modules above
  const { dataPath, functionPath } = makeQrPathSplit(model, options);

  // The center of large symbols can contain an alignment pattern. Restore
  // its light cells as well as its dark cells above the knockout.
  let light = '';
  const from = Math.max(0, Math.floor((qrPx - padded) / (2 * moduleSize)));
  const to = model.size - from;
  for (let y = from; y < to; y++)
    for (let x = from; x < to; x++) {
      const i = y * model.size + x;
      if (model.functionMask[i] && !model.modules[i])
        light +=
          'M' +
          (quietLeft + x * moduleSize) +
          ' ' +
          (quietTop + y * moduleSize) +
          'h' +
          moduleSize +
          'v' +
          moduleSize +
          'h-' +
          moduleSize +
          'z';
    }
  const logoImgX = logoX + logoPadding;
  const logoImgY = logoY + logoPadding;

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"` +
    ` width="${outer}" height="${outer}" viewBox="0 0 ${outer} ${outer}"` +
    ` role="img" aria-label="${ea(title)}" shape-rendering="crispEdges">` +
    `<title>${ea(title)}</title>` +
    `<rect width="100%" height="100%" fill="${ea(bg)}"/>` +
    // Layer 1: data modules (the logo covers some of these cells)
    `<path fill="${ea(fg)}" d="${dataPath}"/>` +
    // Layer 2: logo background + logo image
    `<rect x="${logoX.toFixed(1)}" y="${logoY.toFixed(1)}"` +
    ` width="${padded.toFixed(1)}" height="${padded.toFixed(1)}"` +
    ` rx="${ea(logoRadius)}" ry="${ea(logoRadius)}"` +
    ` fill="${ea(logoBg)}"/>` +
    `<image href="${ea(logoDataUrl)}"` +
    ` x="${logoImgX.toFixed(1)}" y="${logoImgY.toFixed(1)}"` +
    ` width="${logoSize.toFixed(1)}" height="${logoSize.toFixed(1)}"` +
    ` preserveAspectRatio="xMidYMid meet"/>` +
    (light ? '<path fill="' + ea(bg) + '" d="' + light + '"/>' : '') +
    // Layer 3: function modules — always on top, never obscured
    `<path fill="${ea(fnFg)}" d="${functionPath}"/>` +
    `</svg>`
  );
}

export class QrLogoFitError extends Error {
  constructor(attempts) {
    super('No readable logo size found. Increase contrast or size, or use a style without a logo.');
    this.name = 'QrLogoFitError';
    this.attempts = attempts;
  }
}

/** Scan descending sizes. Decode success is not monotone across integer sizes. */
export async function fitQrLogo(
  model,
  logoDataUrl,
  { verify, signal, minLogoSize = 1, step = 1, ...options } = {},
) {
  if (typeof verify !== 'function')
    throw new TypeError('A verify(svg, logoSize) function is required');
  if (
    !Number.isSafeInteger(step) ||
    step < 1 ||
    !Number.isSafeInteger(minLogoSize) ||
    minLogoSize < 1
  )
    throw new RangeError('Invalid logo search range');
  const { maxLogoSize, qrPx, logoPadding, moduleSize } = geometry(model, options);
  // A centered alignment pattern can completely hide tiny logo candidates.
  const center = (model.size - 1) / 2;
  for (let radius = 0; radius <= center; radius++) {
    let fullyCovered = true;
    for (let y = center - radius; y <= center + radius && fullyCovered; y++)
      for (let x = center - radius; x <= center + radius; x++)
        if (!model.functionMask[y * model.size + x]) {
          fullyCovered = false;
          break;
        }
    if (!fullyCovered) break;
    minLogoSize = Math.max(minLogoSize, (radius * 2 + 1) * moduleSize + 1);
  }
  signal?.throwIfAborted();
  let attempts = 0;
  for (let px = maxLogoSize; px >= minLogoSize; px = Math.max(minLogoSize, px - step)) {
    signal?.throwIfAborted();
    const svg = makeQrWithLogoSvg(model, logoDataUrl, { ...options, logoSize: px });
    const ok = await verify(svg, px);
    signal?.throwIfAborted();
    attempts++;
    if (typeof ok !== 'boolean') throw new TypeError('verify must return a boolean');
    if (ok)
      return {
        svg,
        logoSize: px,
        logoPadding,
        attempts,
        coverageFraction: ((px + logoPadding * 2) / qrPx) ** 2,
      };
    if (px === minLogoSize) break;
  }
  throw new QrLogoFitError(attempts);
}

// ─── Browser helpers ───────────────────────────────────────────────────────────

/**
 * Fetches an image URL and converts it to a base64 data URL.
 * Browser-only (requires fetch + FileReader or canvas).
 *
 * @param {string} src    - URL of the image (JPEG, PNG, SVG, WebP…)
 * @param {object} [opts]
 * @param {AbortSignal} [opts.signal]
 * @returns {Promise<string>} base64 data URL
 */
export async function loadLogoAsDataUrl(src, { signal } = {}) {
  signal?.throwIfAborted();
  // Try fetch first (works for remote URLs with CORS, local URLs, data URIs)
  if (src.startsWith('data:')) return src; // already a data URL

  const res = await fetch(src, { signal });
  if (!res.ok) throw new Error(`loadLogoAsDataUrl: fetch failed ${res.status} for ${src}`);

  const blob = await res.blob();
  const reader = new FileReader();
  const dataUrl = await new Promise((resolve, reject) => {
    reader.onload = () => resolve(/** @type {string} */ (reader.result));
    reader.onerror = () => reject(new Error('FileReader failed'));
    reader.readAsDataURL(blob);
  });
  signal?.throwIfAborted();
  return dataUrl;
}

/**
 * Browser convenience: loads a logo from a URL and returns a complete QR SVG string.
 * Equivalent to `makeQrWithLogoSvg(model, await loadLogoAsDataUrl(src), opts)`.
 *
 * @param {import('../core/encoder.js').QRModel} model
 * @param {string} logoSrc   - URL of the logo image.
 * @param {object} [opts]    - Same options as makeQrWithLogoSvg, plus `signal`.
 * @returns {Promise<string>} Complete SVG markup.
 */
export async function buildQrWithLogoSvgAsync(model, logoSrc, opts = {}) {
  const { signal, ...svgOpts } = opts;
  const dataUrl = await loadLogoAsDataUrl(logoSrc, { signal });
  signal?.throwIfAborted();
  return makeQrWithLogoSvg(model, dataUrl, svgOpts);
}
