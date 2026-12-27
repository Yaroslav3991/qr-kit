import type { QrExportVerification } from './verify.js';
export interface QrPosition {
  x: number;
  y: number;
  size: number;
}

export interface QrCompositeOptions {
  svgEl: SVGSVGElement;
  templateSrc: string;
  qr?: QrPosition;
  mime?: string;
  quality?: number;
  scale?: number;
  debug?: boolean;
}

/** Composites QR onto a background image and returns a Blob (no download). */
export function buildQrCompositeBlob(
  opts: QrCompositeOptions & { signal?: AbortSignal },
): Promise<Blob>;

/** Composites QR onto a background image and triggers a download. */
export function downloadQrComposite(
  opts: QrCompositeOptions & { fileName?: string; verification?: QrExportVerification },
): Promise<void>;

/** @deprecated Use `downloadQrComposite` instead. */
export const downloadLeafletImage: typeof downloadQrComposite;
