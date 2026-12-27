/** Reopen the encoded file. Always verify pixels from the final bytes. */
async function imageCanvas(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export class QrExportError extends Error {
  constructor(reason) {
    super(reason);
    this.name = 'QrExportError';
  }
}

/** Inject the decoder and, for PDF, a page renderer so browser consumers choose their own engines. */
export async function verifyQrExport(blob, { value, decode, renderPdf, signal } = {}) {
  signal?.throwIfAborted();
  if (typeof value !== 'string' || !value.length || typeof decode !== 'function')
    throw new TypeError('Expected a nonempty value and a decode(imageData) function');
  if (!blob?.size) throw new QrExportError('Empty export');
  const mime = blob.type.split(';')[0].trim().toLowerCase();
  let canvas;
  if (mime === 'application/pdf') {
    if (typeof renderPdf !== 'function')
      throw new TypeError('PDF verification needs renderPdf(blob)');
    canvas = await renderPdf(blob, signal);
  } else if (['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp'].includes(mime)) {
    canvas = await imageCanvas(blob);
  } else throw new TypeError('Unsupported QR export type');
  signal?.throwIfAborted();
  const { width, height } = canvas;
  if (!width || !height) throw new QrExportError('The exported image has no pixels');
  const pixels = canvas
    .getContext('2d', { willReadFrequently: true })
    .getImageData(0, 0, width, height);
  const actual = await decode(pixels);
  signal?.throwIfAborted();
  const expected = new TextEncoder().encode(value);
  if (!actual || actual.length !== expected.length || expected.some((b, i) => actual[i] !== b))
    throw new QrExportError('The exported QR could not be decoded to the original bytes');
  return blob;
}
