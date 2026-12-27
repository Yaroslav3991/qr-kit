// Browser recipe for a bundler with the optional "jsqr" package installed.
import jsQR from 'jsqr';
import { makeQr } from 'qr-kit/core';
import { fitQrLogo } from 'qr-kit/logo';

export async function verifiedLogo(value, logoDataUrl, signal) {
  const model = makeQr(value, { eccLevel: 'M', maxVersion: 12 });
  const expected = new TextEncoder().encode(value);
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  return fitQrLogo(model, logoDataUrl, {
    size,
    signal,
    minLogoSize: 8,
    async verify(svg) {
      const image = new Image();
      image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      await image.decode();
      ctx.drawImage(image, 0, 0, size, size);
      const result = jsQR(ctx.getImageData(0, 0, size, size).data, size, size);
      return (
        !!result &&
        result.binaryData.length === expected.length &&
        expected.every((byte, i) => byte === result.binaryData[i])
      );
    },
  });
}
