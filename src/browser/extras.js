// Images and their captions share a reserved row. Prefer the space below the code.
// If no complete strip fits, refuse the layout before loading any assets.
export function placeImages({ page, qr }, labels, images) {
  if (!images.length) return [];
  const { width, height } = page;
  const strips = [
    [0, 0, width, qr.y],
    [0, qr.y + qr.size, width, height - qr.y - qr.size],
    [0, 0, qr.x, height],
    [qr.x + qr.size, 0, width - qr.x - qr.size, height],
  ];
  for (const [x, y, w, h] of strips) {
    const columns = Math.floor((w - 8) / 136);
    if (columns < 1 || h < Math.ceil(images.length / columns) * 110 + 8) continue;
    const positions = images.map((_, index) => ({
      x: x + 12 + 136 * (index % columns),
      y: y + h - 92 - 110 * Math.floor(index / columns),
    }));
    if (
      positions.some((pos) =>
        labels.some(
          (line) =>
            line.x < pos.x + 120 &&
            line.x + line.width > pos.x &&
            line.y - 6 < pos.y + 80 &&
            line.y + line.size > pos.y - 20,
        ),
      )
    )
      continue;
    return positions;
  }
  throw new RangeError('Leave room for all PDF images and captions.');
}
