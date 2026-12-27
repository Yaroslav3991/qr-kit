import { placeImages } from './extras.js';
import { saveOutput } from './download.js';
import { resolvePdfLayout, pdfLabels } from './page.js';
export { resolvePdfLayout, pdfLabels } from './page.js';
// src/browser/pdf.js
// Zero-dependency browser PDF builder: assembles a PDF with a background image
// and a QR code, both embedded as JPEG XObjects.
//
// IMPORTANT: PDF coordinates originate from the BOTTOM-LEFT corner of the page.

import {
  svgToPngDataURL,
  pngDataURLtoJpegBytes,
  dataURLToImage,
  dataURLToBytes,
} from './raster.js';

// -----------------------------
// Internal helpers: image loading
// -----------------------------

// Fetches raw image bytes (JPEG/PNG) without re-encoding
async function fetchBytes(url, { signal } = {}) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
  const buf = await res.arrayBuffer();
  return new Uint8Array(buf);
}

// Loads an <img> element without crossOrigin (we only need width/height)
function loadImgNoCors(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load PDF image'));
    img.src = src;
  });
}

// Returns true if bytes start with the JPEG magic number FF D8
function isJpeg(u8) {
  return u8.length > 2 && u8[0] === 0xff && u8[1] === 0xd8;
}

// Re-encodes any image (PNG, WebP, GIF, CMYK JPEG, …) to RGB JPEG via canvas
async function recodeToRgbJpeg(src, quality = 0.92) {
  const img = await loadImgNoCors(src);
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  canvas.getContext('2d').drawImage(img, 0, 0);
  return dataURLToBytes(canvas.toDataURL('image/jpeg', quality));
}

// Detects the number of colour components in a JPEG (1=Gray, 3=RGB/YCbCr, 4=CMYK)
function jpegComponents(u8) {
  let i = 0;
  if (u8[i++] !== 0xff || u8[i++] !== 0xd8) return null; // not a JPEG
  while (i + 4 < u8.length) {
    if (u8[i] !== 0xff) {
      i++;
      continue;
    }
    const marker = u8[i + 1];
    i += 2;
    if (marker === 0xda) break; // SOS marker — image data starts here
    const len = (u8[i] << 8) | u8[i + 1];
    i += 2;
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      // SOF0/1/2: precision(1), H(2), W(2), Nf(1)
      return u8[i + 5] || null;
    } else {
      i += len - 2;
    }
  }
  return null;
}

function colorSpaceDictForJpeg(u8) {
  const nf = jpegComponents(u8);
  if (nf === 1) return { cs: '/DeviceGray', decode: '' };
  if (nf === 4) return { cs: '/DeviceCMYK', decode: ' /Decode [1 0 1 0 1 0 1 0]' };
  return { cs: '/DeviceRGB', decode: '' }; // default
}

// -----------------------------
// Internal helpers: PDF low-level
// -----------------------------

function arrayBufferToLatin1(buf) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
  return s;
}

function strToBytesLatin1(str) {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 0xff;
  return out;
}

function concatBytes(...parts) {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

// Binary stream object (used for image XObjects)
// << >> delimiters and CRLF around stream/endstream are required by PDF spec
function streamObj({ dict, bytes }) {
  const head = `<< ${dict} >>\r\nstream\r\n`;
  const tail = `\r\nendstream`;
  return head + arrayBufferToLatin1(bytes) + tail;
}

// ASCII content stream (used for page content operators)
function streamRaw(content) {
  const length = content.length;
  return `<< /Length ${length} >>\r\nstream\r\n${content}\r\nendstream`;
}

// Assembles a complete PDF byte sequence from an array of object strings.
// The binary comment after the header tells viewers that the file contains binary streams.
function assemblePDF(objects) {
  const header = '%PDF-1.7\r\n%\xFF\xFF\xFF\xFF\r\n';
  const bodyParts = objects.map((o, i) => `${i + 1} 0 obj\r\n${o}\r\nendobj\r\n`);
  const body = bodyParts.join('');

  const offsets = [0];
  let cursor = header.length;
  for (const part of bodyParts) {
    offsets.push(cursor);
    cursor += part.length;
  }

  const xrefStart = header.length + body.length;
  let xref = `xref\r\n0 ${objects.length + 1}\r\n0000000000 65535 f \r\n`;
  for (let i = 1; i <= objects.length; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \r\n`;
  }

  const trailer = `trailer\r\n<< /Size ${objects.length + 1} /Root ${objects.length} 0 R >>\r\nstartxref\r\n${xrefStart}\r\n%%EOF`;

  return {
    pdfBytes: concatBytes(
      strToBytesLatin1(header),
      strToBytesLatin1(body),
      strToBytesLatin1(xref),
      strToBytesLatin1(trailer),
    ),
  };
}

function downloadBytes(bytes, filename, verification) {
  const blob = new Blob([bytes], { type: 'application/pdf' });
  return saveOutput(blob, filename, verification);
}

// Escapes a string for use inside a PDF text literal (ASCII only)
function escapePDFText(s) {
  return String(s).replace(/[\\()]/g, (m) => ({ '\\': '\\\\', '(': '\\(', ')': '\\)' })[m]);
}

// -----------------------------
// PUBLIC API — Data primitives (return bytes, no side effects)
// -----------------------------

/**
 * Builds a single-page PDF and returns it as a Uint8Array.
 * Use this to send the PDF to a server, store in state, or test without triggering a download.
 *
 * @param {object} opts - Same options as downloadQrPdf except no `fileName`.
 * @returns {Promise<Uint8Array>}
 */
export async function buildQrPdfBytes({
  svgEl,
  title = 'Leaflet',
  org,
  url,
  notes = [],
  images = [],
  page,
  qr,
}) {
  const layout = resolvePdfLayout({ page, qr });
  const { width: pageW, height: pageH } = layout.page;
  const { x: qrX, y: qrY, size: qrSize } = layout.qr;
  const labels = pdfLabels({ ...layout, title, org, url, notes });
  const positions = placeImages(layout, labels, images);
  const qrDataUrl = await svgToPngDataURL(svgEl, 3);
  const qrJpegBytes = await pngDataURLtoJpegBytes(qrDataUrl, 0.92);
  const qrImgEl = await dataURLToImage(qrDataUrl);

  const extra = [];
  for (const [index, item] of images.entries()) {
    const imgEl = await loadImgNoCors(item.src);
    let bytes = await fetchBytes(item.src);
    if (!isJpeg(bytes)) bytes = await recodeToRgbJpeg(item.src, 0.9);
    extra.push({ imgEl, bytes, spec: colorSpaceDictForJpeg(bytes) });
    if (item.caption) {
      const { x, y } = positions[index];
      labels.push({ text: String(item.caption), x, y: y - 14, width: 120, size: 10 });
    }
  }
  const objs = [],
    addObj = (s) => {
      objs.push(s);
      return objs.length;
    };
  const fontId = addObj(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>`);
  const qrSpec = colorSpaceDictForJpeg(qrJpegBytes);
  const qrId = addObj(
    streamObj({
      dict: `/Type /XObject /Subtype /Image /Width ${qrImgEl.width} /Height ${qrImgEl.height} /ColorSpace ${qrSpec.cs}${qrSpec.decode} /BitsPerComponent 8 /Filter /DCTDecode /Length ${qrJpegBytes.length}`,
      bytes: qrJpegBytes,
    }),
  );
  const extraIds = extra.map((e) =>
    addObj(
      streamObj({
        dict: `/Type /XObject /Subtype /Image /Width ${e.imgEl.width} /Height ${e.imgEl.height} /ColorSpace ${e.spec.cs}${e.spec.decode} /BitsPerComponent 8 /Filter /DCTDecode /Length ${e.bytes.length}`,
        bytes: e.bytes,
      }),
    ),
  );

  const c = [];
  const fonts = [];
  for (const { text, size, x, y, width } of labels) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    ctx.font = size + 'px sans-serif';
    const natural = ctx.measureText(text).width;
    const scale = Math.min(1, width / Math.max(1, natural));
    if (/^[ -~]*$/.test(text)) {
      c.push(
        'BT /F1 ' +
          size +
          ' Tf ' +
          Number((scale * 100).toFixed(6)) +
          ' Tz ' +
          x +
          ' ' +
          y +
          ' Td (' +
          escapePDFText(text) +
          ') Tj ET',
      );
    } else {
      // A browser-rendered line preserves Cyrillic and other non-WinAnsi glyphs.
      const w = Math.min(width, Math.ceil(natural) + 2),
        h = size * 1.5;
      const density = Math.min(3, 4096 / w);
      canvas.width = Math.ceil(w * density);
      canvas.height = Math.ceil(h * density);
      ctx.scale(density, density);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, w + 1, h + 1);
      ctx.fillStyle = '#111';
      ctx.font = size + 'px sans-serif';
      ctx.fillText(text, 0, size, w);
      const bytes = dataURLToBytes(canvas.toDataURL('image/jpeg', 0.98));
      const id = addObj(
        streamObj({
          dict:
            '/Type /XObject /Subtype /Image /Width ' +
            canvas.width +
            ' /Height ' +
            canvas.height +
            ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' +
            bytes.length,
          bytes,
        }),
      );
      fonts.push('/Text' + id + ' ' + id + ' 0 R');
      c.push(
        'q ' +
          w +
          ' 0 0 ' +
          h +
          ' ' +
          x +
          ' ' +
          Number((y - h + size).toFixed(6)) +
          ' cm /Text' +
          id +
          ' Do Q',
      );
    }
  }
  c.push(`q ${qrSize} 0 0 ${qrSize} ${qrX} ${qrY} cm /ImQR Do Q`);
  for (const [i, { x, y }] of positions.entries()) {
    c.push('q 120 0 0 80 ' + x + ' ' + y + ' cm /Im' + i + ' Do Q');
  }
  const cId = addObj(streamRaw(c.join('\n')));
  const xObj = [
    ...fonts,
    `/ImQR ${qrId} 0 R`,
    ...extraIds.map((id, i) => `/Im${i} ${id} 0 R`),
  ].join(' ');
  const rId = addObj(
    `<< /ProcSet [/PDF /ImageC] /Font << /F1 ${fontId} 0 R >> /XObject << ${xObj} >> >>`,
  );
  const pgId = addObj(
    `<< /Type /Page /Parent 0 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources ${rId} 0 R /Contents ${cId} 0 R >>`,
  );
  const psId = addObj(`<< /Type /Pages /Kids [${pgId} 0 R] /Count 1 >>`);
  objs[pgId - 1] =
    `<< /Type /Page /Parent ${psId} 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources ${rId} 0 R /Contents ${cId} 0 R >>`;
  addObj(`<< /Type /Catalog /Pages ${psId} 0 R >>`);
  return assemblePDF(objs).pdfBytes;
}

/**
 * Builds a PDF with a full-page background image + QR overlay, returns Uint8Array.
 * Use this to upload to a server, test, or create a Blob manually.
 *
 * @param {object} opts - Same as downloadPdfWithTemplateImage except no `fileName`.
 * @returns {Promise<Uint8Array>}
 */
export async function buildPdfWithTemplateBytes({
  svgEl,
  templateSrc,
  page = { width: 595.276, height: 841.89 },
  qr = { x: 420, y: 130, size: 160 },
  recodeBgToRgb = false,
  signal,
}) {
  signal?.throwIfAborted?.();
  const layout = resolvePdfLayout({ page, qr });
  const { width: pageW, height: pageH } = layout.page;
  qr = layout.qr;
  const bgImgEl = await loadImgNoCors(templateSrc);
  let bgBytes = await fetchBytes(templateSrc, { signal });
  if (recodeBgToRgb || !isJpeg(bgBytes)) bgBytes = await recodeToRgbJpeg(templateSrc, 0.92);
  const bgSpec = colorSpaceDictForJpeg(bgBytes);

  const qrPngUrl = await svgToPngDataURL(svgEl, 3);
  const qrImgEl = await dataURLToImage(qrPngUrl);
  const qrBytes = await pngDataURLtoJpegBytes(qrPngUrl, 0.92);
  const qrSpec = colorSpaceDictForJpeg(qrBytes);

  const objs = [],
    addObj = (s) => {
      objs.push(s);
      return objs.length;
    };
  const bgId = addObj(
    streamObj({
      dict: `/Type /XObject /Subtype /Image /Width ${bgImgEl.width} /Height ${bgImgEl.height} /ColorSpace ${bgSpec.cs}${bgSpec.decode} /BitsPerComponent 8 /Filter /DCTDecode /Length ${bgBytes.length}`,
      bytes: bgBytes,
    }),
  );
  const qrId = addObj(
    streamObj({
      dict: `/Type /XObject /Subtype /Image /Width ${qrImgEl.width} /Height ${qrImgEl.height} /ColorSpace ${qrSpec.cs}${qrSpec.decode} /BitsPerComponent 8 /Filter /DCTDecode /Length ${qrBytes.length}`,
      bytes: qrBytes,
    }),
  );
  const cId = addObj(
    streamRaw(
      `q ${pageW} 0 0 ${pageH} 0 0 cm /ImBG Do Q\nq ${qr.size} 0 0 ${qr.size} ${qr.x} ${qr.y} cm /ImQR Do Q`,
    ),
  );
  const rId = addObj(
    `<< /ProcSet [/PDF /ImageC] /XObject << /ImBG ${bgId} 0 R /ImQR ${qrId} 0 R >> >>`,
  );
  const pgId = addObj(
    `<< /Type /Page /Parent 0 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources ${rId} 0 R /Contents ${cId} 0 R >>`,
  );
  const psId = addObj(`<< /Type /Pages /Kids [${pgId} 0 R] /Count 1 >>`);
  objs[pgId - 1] =
    `<< /Type /Page /Parent ${psId} 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources ${rId} 0 R /Contents ${cId} 0 R >>`;
  addObj(`<< /Type /Catalog /Pages ${psId} 0 R >>`);
  return assemblePDF(objs).pdfBytes;
}

// -----------------------------
// PUBLIC API — Download wrappers (browser side-effects)
// -----------------------------

/**
 * Generates a single-page PDF (title + optional text + QR code) and triggers a download.
 *
 * Non-ASCII labels are embedded as images.
 * @param {object} opts
 * @param {SVGSVGElement} opts.svgEl
 * @param {string}  [opts.title]
 * @param {string}  [opts.org]
 * @param {string}  [opts.url]
 * @param {string[]} [opts.notes]
 * @param {Array<{src: string, caption?: string}>} [opts.images]
 * @param {string}  [opts.fileName='leaflet.pdf']
 */
export async function downloadQrPdf({ fileName = 'leaflet.pdf', verification, ...options }) {
  return downloadBytes(await buildQrPdfBytes(options), fileName, verification);
}

/** @deprecated Use `downloadQrPdf` instead. */
export const downloadLeafletPDF = downloadQrPdf;

/**
 * Generates a PDF with a full-page background image and QR overlay, then triggers a download.
 *
 * Background images are auto-converted to RGB JPEG if needed (PNG, WebP, CMYK JPEG).
 * Set `recodeBgToRgb: true` to force this even for regular JPEGs (e.g. CMYK sources).
 *
 * @param {object}  opts
 * @param {SVGSVGElement} opts.svgEl
 * @param {string}  opts.templateSrc
 * @param {{ width: number, height: number }} [opts.page]  - Default: A4
 * @param {{ x: number, y: number, size: number }} [opts.qr] - pt from bottom-left
 * @param {string}  [opts.fileName='leaflet.pdf']
 * @param {boolean} [opts.recodeBgToRgb=false]
 */
export async function downloadPdfWithTemplateImage({
  svgEl,
  templateSrc,
  page = { width: 595.276, height: 841.89 },
  qr = { x: 420, y: 130, size: 160 },
  fileName = 'leaflet.pdf',
  verification,
  recodeBgToRgb = false,
}) {
  const bytes = await buildPdfWithTemplateBytes({ svgEl, templateSrc, page, qr, recodeBgToRgb });
  return downloadBytes(bytes, fileName, verification);
}
