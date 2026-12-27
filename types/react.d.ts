import type * as React from 'react';
import type { QRModel, EccLevel } from './qr-core.js';

export interface QRCodeGeneratorProps {
  fallbackToL?: boolean;
  fnColor?: string;
  quietZoneModules?: number;
  renderError?: (error: Error) => React.ReactNode;
  value: string;
  size?: number;
  margin?: number;
  title?: string;
  ariaLabel?: string;
  fg?: string;
  bg?: string;
  eccLevel?: EccLevel;
  maxVersion?: number;
  /** Render with rounded module corners. Default: false. */
  rounded?: boolean;
  /**
   * Called when ECC M is silently downgraded to ECC L because the input
   * is too long for ECC M at the given maxVersion.
   */
  onEccFallback?: (from: EccLevel, to: EccLevel) => void;
  className?: string;
}

declare const QRCodeGenerator: React.ForwardRefExoticComponent<
  QRCodeGeneratorProps & React.RefAttributes<SVGSVGElement>
>;
export default QRCodeGenerator;

/* ── useQrCode hook ─────────────────────────────────────────────────────── */

export interface UseQrCodeOptions {
  eccLevel?: EccLevel;
  maxVersion?: number;
  fallbackToL?: boolean;
  onEccFallback?: (from: EccLevel, to: EccLevel) => void;
}

export interface UseQrCodeResult {
  model: QRModel | null;
  error: Error | null;
  actualEccLevel: EccLevel | null;
}

/**
 * React hook. Returns the raw QRModel — use with your own renderer
 * (custom SVG, WebGL, canvas, branded finder patterns, etc.)
 */
export function useQrCode(value: string, opts?: UseQrCodeOptions): UseQrCodeResult;

export interface UseQrWorkerResult {
  model: QRModel | null;
  error: Error | null;
  /** True while the Worker is computing. */
  pending: boolean;
}

/**
 * React hook that computes QR codes in a background Web Worker.
 * Use for v7–12 or real-time input animations to avoid frame drops.
 * Requires a bundler that supports `new URL('../worker/qr.worker.js', import.meta.url)`.
 */
export function useQrWorker(
  value: string,
  opts?: {
    eccLevel?: EccLevel;
    maxVersion?: number;
  },
): UseQrWorkerResult;

export { QRCodeGenerator };
