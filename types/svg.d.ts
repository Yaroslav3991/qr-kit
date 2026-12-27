import type { QRModel } from './qr-core.js';

export interface MakeQrPathOptions {
  size?: number;
  margin?: number;
  quietZoneModules?: number;
  rounded?: boolean;
}

/**
 * Returns a compact SVG path `d` attribute string.
 * One `<path>` covers the entire QR — fewer DOM nodes, faster rendering, easier styling.
 */
export function makeQrPath(model: QRModel, opts?: MakeQrPathOptions): string;

/**
 * Returns two separate path strings: one for data modules and one for function modules.
 * Lets you style finder/timing patterns differently from data modules.
 */
export function makeQrPathSplit(
  model: QRModel,
  opts?: MakeQrPathOptions,
): { dataPath: string; functionPath: string };

export interface MakeQrSvgStringOptions {
  fnColor?: string | null;
  size?: number;
  margin?: number;
  quietZoneModules?: number;
  fg?: string;
  bg?: string;
  title?: string;
  rounded?: boolean;
}

/**
 * Returns a complete, self-contained SVG string.
 * Write to .svg file or use as `<img src="data:image/svg+xml,...">`.
 */
export function makeQrSvgString(model: QRModel, opts?: MakeQrSvgStringOptions): string;

export function escapeXml(value: unknown): string;
