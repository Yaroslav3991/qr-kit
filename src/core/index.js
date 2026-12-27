// Framework-independent entry. No React, browser or Worker imports.
export { makeQr, getModule, isFunctionModule, QrInputTooLongError } from './encoder.js';
export { computeLayout } from './layout.js';
export { makeQrPath, makeQrPathSplit, makeQrSvgString } from '../renderers/svg.js';
export { sanitizeUrlForQR, utf8ByteLen } from '../links/url.js';
export { buildQrLink } from '../links/link.js';
export { qrCapacity } from './encoder.js';
