import { moduleRadius } from './shape.js';
import { renderLayout } from '../core/layout.js';

export function escapeXml(value) {
  return String(value)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff\ufffe\uffff]/gu, '\ufffd')
    .replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
}

function paths(model, options, split) {
  const { moduleSize: ms, quietLeft, quietTop } = renderLayout(model, options);
  const { modules, functionMask, size: n } = model;
  const r = moduleRadius(ms);
  let dataPath = '',
    functionPath = '';
  for (let i = 0; i < modules.length; i++) {
    if (!modules[i]) continue;
    const px = quietLeft + (i % n) * ms,
      py = quietTop + Math.floor(i / n) * ms;
    const functional = !!functionMask[i];
    const segment =
      options.rounded && !functional
        ? `M${px + r},${py}h${ms - 2 * r}a${r},${r} 0 0 1 ${r},${r}v${ms - 2 * r}a${r},${r} 0 0 1 -${r},${r}h-${ms - 2 * r}a${r},${r} 0 0 1 -${r},-${r}v-${ms - 2 * r}a${r},${r} 0 0 1 ${r},-${r}z`
        : 'M' + px + ' ' + py + 'h' + ms + 'v' + ms + 'h-' + ms + 'z';
    if (split && functional) functionPath += segment;
    else dataPath += segment;
  }
  return { dataPath, functionPath };
}
export function makeQrPath(model, options = {}) {
  return paths(model, options, false).dataPath;
}
export function makeQrPathSplit(model, options = {}) {
  return paths(model, options, true);
}

export function makeQrSvgString(model, options = {}) {
  const { fg = '#000', bg = '#fff', title = 'QR Code', fnColor } = options;
  const { outer } = renderLayout(model, options);
  const { dataPath, functionPath } = paths(model, options, !!fnColor);
  const label = escapeXml(title);
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    outer +
    '" height="' +
    outer +
    '" viewBox="0 0 ' +
    outer +
    ' ' +
    outer +
    '" role="img" aria-label="' +
    label +
    '" shape-rendering="crispEdges">' +
    '<title>' +
    label +
    '</title><rect width="100%" height="100%" fill="' +
    escapeXml(bg) +
    '"/>' +
    '<path fill="' +
    escapeXml(fg) +
    '" d="' +
    dataPath +
    '"/>' +
    (functionPath ? '<path fill="' + escapeXml(fnColor) + '" d="' + functionPath + '"/>' : '') +
    '</svg>'
  );
}
