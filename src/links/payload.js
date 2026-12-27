/**
 * Encodes a string to Base64 preserving full UTF-8.
 * @param {string} str
 * @returns {string}
 */
export function b64utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}
