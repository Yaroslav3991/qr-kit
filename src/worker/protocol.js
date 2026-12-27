import { makeQr } from '../core/encoder.js';
export function runRequest({ id, value, eccLevel = 'M', maxVersion = 6 }) {
  try {
    return { id, model: makeQr(value, { eccLevel, maxVersion }) };
  } catch (error) {
    return { id, error: String(error) };
  }
}
