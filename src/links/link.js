// src/links/link.js
// Universal QR link builder with automatic payload fitting.
// No external dependencies. Works in any browser environment.

import { utf8ByteLen } from './url.js';

import { b64utf8 } from './payload.js';
import { fitPrefix } from './budget.js';
/**
 * Builds a QR-friendly URL with a JSON payload encoded as Base64 in a query parameter.
 *
 * Two URLs are returned:
 *  - `fullUrl`  — complete URL for sharing/copying (includes all params)
 *  - `qrUrl`    — trimmed URL optimised to fit within `qrBudgetBytes` (for the QR code itself)
 *
 * The `payload` object is serialised to JSON and base64-encoded into `paramName`.
 * An optional `trimKey` specifies which string field to shorten (by code point)
 * if the full payload exceeds the byte budget.
 *
 * @param {object} opts
 * @param {string}  opts.baseUrl            - Base URL, e.g. "https://example.com/landing"
 * @param {object}  opts.payload            - Arbitrary JSON payload (will be base64-encoded)
 * @param {string}  [opts.paramName]        - Query parameter name for the encoded payload (default: "data")
 * @param {object}  [opts.extraParams]      - Additional query params added to fullUrl only (e.g. UTM tags)
 * @param {number}  [opts.qrBudgetBytes]    - Max byte length of qrUrl (default: 134, fits QR v6-L)
 * @param {boolean} [opts.removeProtocol]   - Strip https:// from qrUrl to save bytes (default: true)
 * @param {string}  [opts.trimKey]          - Payload key to shorten when budget is exceeded
 * @param {'trim'|'drop'|'error'} [opts.strategy] - Overflow strategy (default: 'trim')
 *
 * @returns {{ fullUrl: string, qrUrl: string, trimmed: boolean, removed: boolean, error?: string }}
 *
 * @example
 * // Basic usage
 * const { fullUrl, qrUrl } = buildQrLink({
 *   baseUrl: 'https://example.com/join',
 *   payload: { userId: '123', plan: 'pro' },
 *   extraParams: { utm_source: 'poster', utm_medium: 'print' },
 * });
 *
 * @example
 * // With promo code trimming
 * const { fullUrl, qrUrl, trimmed } = buildQrLink({
 *   baseUrl: 'https://example.com/promo',
 *   payload: { ref: 'abc', code: 'SUPERSALE2024' },
 *   trimKey: 'code',
 *   strategy: 'trim',
 * });
 */
export function buildQrLink({
  baseUrl,
  payload,
  paramName = 'data',
  extraParams = {},
  qrBudgetBytes = 134,
  removeProtocol = true,
  trimKey = null,
  strategy = 'trim',
}) {
  if (!baseUrl) throw new Error('buildQrLink: baseUrl is required');
  if (!['trim', 'drop', 'error'].includes(strategy))
    throw new RangeError('Unknown overflow strategy');
  if (!paramName?.trim()) throw new TypeError('paramName is required');
  if (!payload || Array.isArray(payload) || typeof payload !== 'object')
    throw new Error('buildQrLink: payload must be an object');

  if (!Number.isSafeInteger(qrBudgetBytes) || qrBudgetBytes < 1)
    throw new RangeError('qrBudgetBytes must be a positive integer');

  const encode = (data) => {
    const url = new URL(baseUrl);
    url.searchParams.set(paramName, b64utf8(JSON.stringify(data)));
    return url;
  };
  const compact = (url) =>
    removeProtocol && ['https:', 'http:'].includes(url.protocol)
      ? url.host + url.pathname + url.search + url.hash
      : url.href;

  const original = encode(payload);
  const qrUrl = compact(original);
  const full = new URL(original.href);
  for (const [k, v] of Object.entries(extraParams)) {
    if (k !== paramName) full.searchParams.set(k, v);
  }

  const base = { fullUrl: full.href, trimmed: false, removed: false };
  const overflow = { ...base, qrUrl: '', error: 'QR payload too long for budget' };
  const fits = (url) => utf8ByteLen(url) <= qrBudgetBytes;
  if (fits(qrUrl)) return { ...base, qrUrl };
  if (strategy === 'error' || !trimKey || !Object.hasOwn(payload, trimKey)) return overflow;

  const reduced = { ...payload };
  delete reduced[trimKey];
  const fallback = compact(encode(reduced));

  if (strategy === 'trim' && typeof payload[trimKey] === 'string') {
    const best = fitPrefix(
      payload[trimKey],
      qrBudgetBytes,
      (value) => compact(encode({ ...payload, [trimKey]: value })),
      fits,
    );
    if (best) return { ...base, qrUrl: best, trimmed: true };
  }
  return fits(fallback) ? { ...base, qrUrl: fallback, removed: true } : overflow;
}
