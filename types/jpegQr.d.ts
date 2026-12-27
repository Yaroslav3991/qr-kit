import type { QrExportVerification } from './verify.js';
import type { EccLevel } from './qr-core.js';

export function downloadBlob(blob: Blob, fileName: string): void;

export interface DownloadQrJpegOptions {
  verification?: QrExportVerification;
  value: string;
  fileName?: string;
  size?: number;
  quietZoneModules?: number;
  fnColor?: string;
  rounded?: boolean;
  margin?: number;
  fg?: string;
  bg?: string;
  eccLevel?: EccLevel;
  maxVersion?: number;
}
export function downloadQrJpeg(opts: DownloadQrJpegOptions): Promise<void>;
