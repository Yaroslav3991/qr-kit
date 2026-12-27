/** Dimensions and coordinates are PDF points measured from the bottom left. */
export function resolvePdfLayout({ page = { width: 595.276, height: 841.89 }, qr } = {}) {
  const { width, height } = page;
  if (![width, height].every((v) => Number.isFinite(v) && v >= 1 && v <= 14400))
    throw new RangeError('Use page dimensions between 1 and 14,400 pt.');
  const side = Math.min(220, width / 2, height / 2);
  const { x, y, size } = qr ?? { x: (width - side) / 2, y: (height - side) / 2, size: side };
  if (
    ![x, y, size].every(Number.isFinite) ||
    size < 1 ||
    x < 0 ||
    y < 0 ||
    x + size > width ||
    y + size > height
  )
    throw new RangeError('Place the entire QR inside the page. X and Y start at the bottom left.');
  // PDF decimal numbers do not allow exponential notation.
  const point = (v) => Number(v.toFixed(6));
  const sidePt = point(size),
    w = point(width),
    h = point(height);
  return {
    page: { width: w, height: h },
    qr: {
      x: point(Math.min(point(x), w - sidePt)),
      y: point(Math.min(point(y), h - sidePt)),
      size: sidePt,
    },
  };
}

/** Use a free strip so that labels can never be covered by the QR. */
export function pdfLabels({ page, qr, title = '', org = '', url = '', notes = [] }) {
  const lines = [
    { text: title, size: 20 },
    ...[org, url, ...notes].map((text) => ({ text, size: 11 })),
  ].filter((line) => line.text);
  if (!lines.length) return [];
  const width = page.width,
    height = page.height;
  const strips = [
    [0, qr.y + qr.size, width, height - qr.y - qr.size],
    [0, 0, width, qr.y],
    [0, 0, qr.x, height],
    [qr.x + qr.size, 0, width - qr.x - qr.size, height],
  ];
  const total = lines.reduce((n, line) => n + line.size + 6, 0);
  const area = strips.find(([, , w, h]) => w >= 72 && h >= total + 20);
  if (!area) throw new RangeError('Leave more space for labels or clear the text fields.');
  const [left, bottom, w, h] = area;
  let top = bottom + h - Math.min(36, h - total - 10);
  return lines.map(({ text, size }) => {
    top -= size;
    const result = { text: String(text), size, x: left + 12, y: top, width: w - 24 };
    top -= 6;
    return result;
  });
}
