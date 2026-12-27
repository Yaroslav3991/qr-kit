/** Error correction level: L, M, Q or H. */
export type EccLevel = 'L' | 'M' | 'Q' | 'H';

/**
 * The result of makeQr(). Treat both typed arrays as read-only.
 *
 * `modules` is a flat Uint8Array of size² elements.
 * Access: `modules[y * size + x]` or use `getModule(model, x, y)`.
 */
export interface QRModel {
  readonly version: number;
  readonly size: number;
  readonly modules: Uint8Array; // flat: modules[y * size + x] === 1 → dark
  readonly functionMask: Uint8Array; // flat: 1 = finder/timing/alignment/format
  readonly eccLevel: EccLevel;
}

/**
 * Thrown when the input string is too long for the requested version and ECC level.
 * Catch by instanceof for typed error handling.
 */
export declare class QrInputTooLongError extends Error {
  constructor(byteLength: number, maxBytes: number, maxVersion: number, eccLevel: EccLevel);
  readonly name: 'QrInputTooLongError';
  readonly byteLength: number; // actual UTF-8 byte length of the input
  readonly maxBytes: number; // maximum the version/ECC can carry
  readonly maxVersion: number;
  readonly eccLevel: EccLevel;
}

export interface MakeQrOptions {
  eccLevel?: EccLevel;
  maxVersion?: number;
}

/**
 * Generates a QR code matrix for the given text (Byte mode, UTF-8).
 * @throws {QrInputTooLongError} if the input exceeds the requested version/ECC capacity.
 */
export function makeQr(text: string, opts?: MakeQrOptions): QRModel;

/**
 * Reads one module value from a flat QRModel.
 * Equivalent to `model.modules[y * model.size + x]`.
 */
export function getModule(model: QRModel, x: number, y: number): 0 | 1;

/**
 * Returns true if the module at (x, y) is a function pattern module
 * (finder, separator, timing, alignment, format/version info).
 */
export function isFunctionModule(model: QRModel, x: number, y: number): boolean;

export function qrCapacity(opts?: MakeQrOptions): number;
