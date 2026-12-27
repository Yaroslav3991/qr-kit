import type { QRModel } from './qr-core.js';

type PlatformCanvas<K extends string> =
  typeof globalThis extends Record<K, { prototype: infer T }> ? T : never;
export interface RenderQrToCanvasOptions {
  quietZoneModules?: number;
  rounded?: boolean;
  size?: number;
  margin?: number;
  fg?: string;
  bg?: string;
  /** Device pixel ratio / export scale. Default: 1. */
  scale?: number;
  /** Optional separate colour for function modules. null = use fg. */
  fnColor?: string | null;
}

/**
 * Renders a QR model onto an existing canvas (or OffscreenCanvas).
 * The caller owns the canvas — no DOM creation.
 */
export function renderQrToCanvas(
  model: QRModel,
  canvas: PlatformCanvas<'HTMLCanvasElement'> | PlatformCanvas<'OffscreenCanvas'>,
  opts?: RenderQrToCanvasOptions,
): void;

/** Creates a new canvas, renders onto it, and returns it. */
export function makeQrCanvas(
  model: QRModel,
  opts?: RenderQrToCanvasOptions,
): PlatformCanvas<'HTMLCanvasElement'>;
