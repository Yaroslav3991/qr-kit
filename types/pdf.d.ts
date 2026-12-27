import type { QrExportVerification } from './verify.js';
export interface PdfLayout {
  page: { width: number; height: number };
  qr: { x: number; y: number; size: number };
}
export function resolvePdfLayout(opts?: Partial<PdfLayout>): PdfLayout;
export function pdfLabels(
  opts: PdfLayout & Pick<QrPdfOptions, 'title' | 'org' | 'url' | 'notes'>,
): Array<{ text: string; size: number; x: number; y: number; width: number }>;
export interface QrPdfOptions extends Partial<PdfLayout> {
  svgEl: SVGSVGElement;
  title?: string;
  org?: string;
  url?: string;
  notes?: string[];
  images?: Array<{ src: string; caption?: string }>;
}

export interface PdfTemplateOptions {
  svgEl: SVGSVGElement;
  templateSrc: string;
  page?: { width: number; height: number };
  qr?: { x: number; y: number; size: number };
  recodeBgToRgb?: boolean;
}

/** Builds a single-page PDF and returns raw bytes. No download. */
export function buildQrPdfBytes(opts: QrPdfOptions): Promise<Uint8Array>;

/** Builds a full-page background + QR PDF and returns raw bytes. No download. */
export function buildPdfWithTemplateBytes(
  opts: PdfTemplateOptions & { signal?: AbortSignal },
): Promise<Uint8Array>;

/** Builds and downloads a single-page PDF. */
export function downloadQrPdf(
  opts: QrPdfOptions & { fileName?: string; verification?: QrExportVerification },
): Promise<void>;

/** Builds and downloads a full-page background + QR PDF. */
export function downloadPdfWithTemplateImage(
  opts: PdfTemplateOptions & { fileName?: string; verification?: QrExportVerification },
): Promise<void>;

/** @deprecated Use `downloadQrPdf` instead. */
export const downloadLeafletPDF: typeof downloadQrPdf;
