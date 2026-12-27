export interface SanitizeUrlOptions {
  /** Params to always keep (exact match). Default: []. */
  whitelist?: string[];
  /**
   * When true (default), all params NOT in whitelist are removed.
   * When false, only known trackers (utm_*, gclid, fbclid, …) are removed.
   */
  aggressive?: boolean;
  /** Keep https:// or http:// from the result. Saves ~8 bytes in the QR. Default: true. */
  preserveProtocol?: boolean;
}

/** Returns the UTF-8 byte length of a string (equivalent to new TextEncoder().encode(s).length). */
export function utf8ByteLen(s: string): number;

/**
 * Strips tracking parameters from a URL and optionally removes the protocol.
 * Returns the unchanged input (trimmed) if the URL is not parseable.
 */
export function sanitizeUrlForQR(input: string, opts?: SanitizeUrlOptions): string;
