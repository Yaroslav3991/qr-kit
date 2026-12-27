export interface LayoutResult {
  outer: number; // actual outer canvas / SVG size (floored to integer)
  moduleSize: number; // pixels per module (integer)
  quietLeft: number; // left offset of first module (px)
  quietTop: number; // top offset of first module (px)
}

/**
 * Computes the pixel geometry for rendering a QR model.
 * Shared by all renderers — guarantees pixel-identical output across SVG, canvas, JPEG.
 */
export function computeLayout(
  moduleCount: number,
  size?: number,
  margin?: number,
  quietZoneModules?: number,
): LayoutResult;

export function renderLayout(
  model: { size: number },
  options?: { size?: number; margin?: number; quietZoneModules?: number },
): LayoutResult;
