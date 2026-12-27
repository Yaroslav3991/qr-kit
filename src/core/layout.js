/** Both pixel and module margins are minima. Extra pixels center the grid. */
export function computeLayout(moduleCount, size = 256, margin = 0, quietZoneModules = 0) {
  if (
    !Number.isSafeInteger(moduleCount) ||
    moduleCount < 1 ||
    !Number.isFinite(size) ||
    size < 1 ||
    !Number.isFinite(margin) ||
    margin < 0 ||
    !Number.isSafeInteger(quietZoneModules) ||
    quietZoneModules < 0
  )
    throw new RangeError('Invalid QR geometry');
  const outer = Math.floor(size);
  const moduleSize = Math.min(
    Math.floor((outer - 2 * Math.ceil(margin)) / moduleCount),
    Math.floor(outer / (moduleCount + 2 * quietZoneModules)),
  );
  if (moduleSize < 1)
    throw new RangeError('Output size is too small for the matrix and quiet zone');
  const quietLeft = Math.floor((outer - moduleSize * moduleCount) / 2);
  return { outer, moduleSize, quietLeft, quietTop: quietLeft };
}

export function renderLayout(
  model,
  { size = 256, margin, quietZoneModules = margin === undefined ? 4 : 0 } = {},
) {
  return computeLayout(model.size, size, margin ?? 0, quietZoneModules);
}
