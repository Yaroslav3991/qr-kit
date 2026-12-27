import { buildQrPdfBytes, verifyQrExport } from 'qr-kit/browser';
import { raster, decodeBytes, crossCheckPixels } from './checks.js';
import { renderPdfRegion } from './pdf-reader.js';

async function encode(item, format, pdf) {
  if (format === 'SVG') return new Blob([item.svg], { type: 'image/svg+xml' });
  if (format === 'PDF') {
    const svgEl = new DOMParser().parseFromString(item.svg, 'image/svg+xml').documentElement;
    const bytes = await buildQrPdfBytes({ svgEl, ...pdf });
    return new Blob([bytes], { type: 'application/pdf' });
  }
  const canvas = await raster(item.svg, item.options.size);
  const mime = 'image/' + format.toLowerCase();
  const file = await new Promise((resolve) => canvas.toBlob(resolve, mime, 0.96));
  if (file?.type !== mime) throw new Error('Unsupported image format');
  return file;
}

export async function checkedExport(item, format, pdf, signal) {
  const blob = await encode(item, format, pdf);
  return verifyQrExport(blob, {
    signal,
    value: item.value,
    decode(pixels) {
      if (item.dual && !crossCheckPixels(pixels, item.value)) return null;
      return decodeBytes(pixels);
    },
    renderPdf: (file, abort) => renderPdfRegion(file, pdf, abort),
  });
}
