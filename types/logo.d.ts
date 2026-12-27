import type { QRModel } from './qr-core.js';

/** Max fraction of QR area used with ECC M logo (6%). */
export const LOGO_MAX_COVERAGE_ECC_M: number;

/** Max fraction of QR area used with ECC L logo (4%). */
export const LOGO_MAX_COVERAGE_ECC_L: number;

export const LOGO_MAX_COVERAGE_ECC_Q: number;
export const LOGO_MAX_COVERAGE_ECC_H: number;
// Keep non-browser consumers independent of lib.dom.
type CancelSignal = typeof globalThis extends { AbortSignal: { prototype: infer S } }
  ? S
  : { readonly aborted: boolean; throwIfAborted(): void };
export interface QrLogoSvgOptions {
  quietZoneModules?: number;
  logoSize?: number;
  fnColor?: string;
  rounded?: boolean;
  /** Outer SVG size in pixels. Default: 256 */
  size?: number;
  /** Quiet-zone padding in pixels. Default: four modules */
  margin?: number;
  /** Data module colour. Default: '#000' */
  fg?: string;
  /** Function module colour (finder/timing). Default: fnColor or fg */
  fnFg?: string;
  /** Background colour. Default: '#fff' */
  bg?: string;
  /**
   * Max fraction of QR area to cover with the logo.
   * Defaults are 4%, 6%, 8% and 10% for L, M, Q and H respectively.
   */
  maxCoverage?: number;
  /** Background padding around logo in px. Default: quarter module, at least 1px */
  logoPadding?: number;
  /** Colour of logo background. Default: '#fff' */
  logoBg?: string;
  /** Border-radius of logo background rect in px. Default: 0 */
  logoRadius?: number;
  /** SVG title. Default: 'QR Code' */
  title?: string;
}

export interface LogoConstraints {
  /** Maximum logo size in pixels. */
  maxLogoSize: number;
  /** Size including padding. Recommended `<image>` container size. */
  paddedSize: number;
  /** Actual coverage fraction (padded logo pixels² / qr pixels²). */
  coverageFraction: number;
}

/**
 * Builds a complete SVG string with a logo embedded in the centre.
 * Zero-DOM: works in Node, Deno, Cloudflare Workers, and browser.
 * @param model     - Output of makeQr().
 * @param logoDataUrl - Base64 data URL of the logo image.
 */
export function makeQrWithLogoSvg(
  model: QRModel,
  logoDataUrl: string,
  opts?: QrLogoSvgOptions,
): string;

/** Returns the default logo size (in pixels) for a given model and output size. */
export function getLogoConstraints(
  model: QRModel,
  options: Pick<
    QrLogoSvgOptions,
    'size' | 'margin' | 'quietZoneModules' | 'maxCoverage' | 'logoPadding'
  >,
): LogoConstraints;
export function getLogoConstraints(
  model: QRModel,
  size?: number,
  margin?: number,
  maxCoverage?: number,
  logoPadding?: number,
): LogoConstraints;

/**
 * Fetches an image URL and converts it to a base64 data URL. Browser-only.
 * @param src    - URL of the logo image.
 * @param opts   - Optional AbortSignal.
 */
export function loadLogoAsDataUrl(src: string, opts?: { signal?: CancelSignal }): Promise<string>;

/**
 * Browser convenience: loads a logo from a URL and returns a complete QR SVG string.
 * @param model    - Output of makeQr().
 * @param logoSrc  - URL of the logo image.
 * @param opts     - Same options as makeQrWithLogoSvg, plus optional signal.
 */
export function buildQrWithLogoSvgAsync(
  model: QRModel,
  logoSrc: string,
  opts?: QrLogoSvgOptions & { signal?: CancelSignal },
): Promise<string>;

export class QrLogoFitError extends Error {
  readonly attempts: number;
  constructor(attempts: number);
}
export interface FitQrLogoOptions extends Omit<QrLogoSvgOptions, 'logoSize'> {
  verify: (svg: string, logoSize: number) => boolean | Promise<boolean>;
  signal?: CancelSignal;
  minLogoSize?: number;
  step?: number;
}
export interface FittedLogo {
  svg: string;
  logoSize: number;
  logoPadding: number;
  attempts: number;
  coverageFraction: number;
}
export function fitQrLogo(
  model: QRModel,
  logoDataUrl: string,
  options: FitQrLogoOptions,
): Promise<FittedLogo>;
