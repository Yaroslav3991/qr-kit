import type { QrExportVerification } from './verify.js';
export function svgToPngDataURL(svgEl: SVGSVGElement, scale?: number): Promise<string>;
export function pngDataURLtoJpegBytes(pngDataURL: string, quality?: number): Promise<Uint8Array>;
export function dataURLToBytes(dataUrl: string): Uint8Array;
export function dataURLToImage(dataUrl: string): Promise<HTMLImageElement>;
export function loadImage(src: string, opts?: { signal?: AbortSignal }): Promise<HTMLImageElement>;

export interface DownloadQrPngOptions {
  verification?: QrExportVerification;
  scale?: number;
  fileName?: string;
}
export function downloadQrPng(svgEl: SVGSVGElement, opts?: DownloadQrPngOptions): Promise<void>;
export function imageURLtoJpegBytes(src: string, quality?: number): Promise<Uint8Array>;
