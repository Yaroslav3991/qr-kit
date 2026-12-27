export interface QrExportVerification {
  value: string;
  /** Return the original byte segment, or null if the image is unreadable. */
  decode: (
    pixels: ImageData,
  ) => ArrayLike<number> | null | undefined | Promise<ArrayLike<number> | null | undefined>;
  /** Required for PDF. Render the actual page or QR region from these bytes. */
  renderPdf?: (file: Blob, signal?: AbortSignal) => HTMLCanvasElement | Promise<HTMLCanvasElement>;
  signal?: AbortSignal;
}
export class QrExportError extends Error {
  constructor(reason: string);
}
/** Resolve with the same Blob after a byte-for-byte match. Reject on errors or mismatches. */
export function verifyQrExport(blob: Blob, options: QrExportVerification): Promise<Blob>;
