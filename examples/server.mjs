// node examples/server.mjs > example.svg
import { makeQr, makeQrSvgString, QrInputTooLongError } from 'qr-kit/core';

try {
  const model = makeQr(process.argv[2] ?? 'https://example.org', {
    eccLevel: 'M',
    maxVersion: 12,
  });
  process.stdout.write(
    makeQrSvgString(model, {
      size: 512,
      title: 'Open the site',
      fnColor: '#234be3',
    }),
  );
} catch (error) {
  if (!(error instanceof QrInputTooLongError)) throw error;
  console.error(`Input uses ${error.byteLength} bytes. Maximum: ${error.maxBytes} bytes.`);
  process.exitCode = 1;
}
