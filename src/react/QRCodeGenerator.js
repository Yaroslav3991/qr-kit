// src/react/QRCodeGenerator.js
// React SVG component that renders a QR code using a single <path>.
// Uses React.forwardRef — pass ref={svgRef} to access the <svg> element
// for PNG/JPEG/PDF export via utils/raster or utils/poster.

import * as React from 'react';
import { useQrCode } from './useQrCode.js';
import { makeQrPath, makeQrPathSplit } from '../renderers/svg.js';
import { renderLayout } from '../core/layout.js';

const DEFAULTS = { size: 256, fg: '#000', bg: '#fff', ecc: 'M', maxV: 6 };

/**
 * Renders a QR code as an inline SVG.
 *
 * Uses a single <path> element instead of hundreds of <rect> elements:
 *  - Fewer DOM nodes, faster rendering
 *  - Single fill target — style with one CSS rule
 *  - Animatable
 *
 * @example
 * const ref = useRef(null);
 * <QRCodeGenerator ref={ref} value="https://example.com" rounded />
 * await downloadQrPng(ref.current);
 */
const QRCodeGenerator = React.forwardRef(function QRCodeGenerator(props, ref) {
  const {
    value,
    size = DEFAULTS.size,
    margin,
    quietZoneModules,
    fnColor,
    renderError,
    fallbackToL = true,
    title = 'QR Code',
    ariaLabel = 'QR code',
    fg = DEFAULTS.fg,
    bg = DEFAULTS.bg,
    eccLevel = DEFAULTS.ecc,
    maxVersion = DEFAULTS.maxV,
    rounded = false,
    onEccFallback,
    className,
  } = props;

  const { model, error } = useQrCode(value, {
    eccLevel,
    maxVersion,
    fallbackToL,
    onEccFallback,
  });

  const fail = (e) =>
    renderError
      ? renderError(e)
      : React.createElement('div', { role: 'alert', className }, 'QR error: ', e.message);
  if (error) return fail(error);
  if (!model) return null;
  const options = { size, margin, quietZoneModules, rounded };
  let outer;
  try {
    outer = renderLayout(model, options).outer;
  } catch (e) {
    return fail(e);
  }
  const { dataPath: d, functionPath } = fnColor
    ? makeQrPathSplit(model, options)
    : { dataPath: makeQrPath(model, options) };
  return React.createElement(
    'svg',
    {
      ref,
      className,
      width: outer,
      height: outer,
      viewBox: '0 0 ' + outer + ' ' + outer,
      role: 'img',
      'aria-label': ariaLabel,
      xmlns: 'http://www.w3.org/2000/svg',
      shapeRendering: 'crispEdges',
      'data-version': model.version,
      'data-modules': model.size,
      'data-ecc': model.eccLevel,
    },
    React.createElement('title', null, title),
    React.createElement('rect', { width: '100%', height: '100%', fill: bg }),
    React.createElement('path', { fill: fg, d }),
    functionPath ? React.createElement('path', { fill: fnColor, d: functionPath }) : null,
  );
});

QRCodeGenerator.displayName = 'QRCodeGenerator';
export default QRCodeGenerator;
