// node examples/server.mjs > example.svg
import { makeQr, makeQrSvgString } from 'qr-kit/core';

const model = makeQr(process.argv[2] || 'https://example.org', {
  eccLevel: 'M',
  maxVersion: 12,
});
process.stdout.write(
  makeQrSvgString(model, { size: 512, title: 'Open the site', fnColor: '#234be3' }),
);
