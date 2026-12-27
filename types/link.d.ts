export type BuildQrLinkStrategy = 'trim' | 'drop' | 'error';

export interface BuildQrLinkOptions {
  /** Base URL (with or without query string). Required. */
  baseUrl: string;
  /** JSON object to encode as a Base64 parameter. Required. */
  payload: Record<string, unknown>;
  /** Payload key whose value to shorten when the URL is too long. */
  trimKey?: string;
  /**
   * What to do when `qrUrl` would exceed `qrBudgetBytes`:
   *  - 'trim'  — Shorten the trimKey value.
   *  - 'drop'  — Remove the trimKey from the QR payload.
   *  - 'error' — Return an error string (no URL produced).
   */
  strategy?: BuildQrLinkStrategy;
  /** Max byte length of qrUrl. Default: 134 (v6 ECC-L). */
  qrBudgetBytes?: number;
  /** Extra params added to fullUrl only (e.g. UTM). */
  extraParams?: Record<string, string>;
  /** Parameter name for the encoded payload. Default: 'data'. */
  paramName?: string;
  /** Strip https:// from qrUrl only. Default: true. */
  removeProtocol?: boolean;
}

export interface BuildQrLinkResult {
  fullUrl: string; // full URL with extra params — for sharing / QR caption
  qrUrl: string; // compact URL — encode this as the QR value
  trimmed: boolean; // true if trimKey was shortened to fit
  removed: boolean; // true if trimKey was removed to fit
  error?: string; // set when the payload cannot fit
}

export function buildQrLink(opts: BuildQrLinkOptions): BuildQrLinkResult;
