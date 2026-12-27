import jsQR from 'jsqr';
import QRCodeReader from '@zxing/library/esm/core/qrcode/QRCodeReader.js';
import RGBLuminanceSource from '@zxing/library/esm/core/RGBLuminanceSource.js';
import BinaryBitmap from '@zxing/library/esm/core/BinaryBitmap.js';
import HybridBinarizer from '@zxing/library/esm/core/common/HybridBinarizer.js';
export const uri = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
export async function raster(svg, size) {
  const img = new Image();
  img.src = uri(svg);
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, size, size);
  return canvas;
}

export function simulate(source, mode) {
  if (mode === 0) return source;
  const size = mode === 1 ? 128 : 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, size, size);
  if (mode === 2) {
    if (!('filter' in ctx)) return null;
    ctx.filter = 'blur(1.5px)';
    ctx.drawImage(canvas, 0, 0);
  }
  return canvas;
}

export function decodeBytes({ width, height, data }) {
  return jsQR(data, width, height, { inversionAttempts: 'attemptBoth' })?.binaryData;
}
export function verify(canvas, bytes) {
  const { width, height } = canvas;
  const result = decodeBytes(canvas.getContext('2d').getImageData(0, 0, width, height));
  return !!result && result.length === bytes.length && result.every((b, i) => b === bytes[i]);
}

export function crossCheck(canvas, text) {
  const { width, height } = canvas;
  return crossCheckPixels(canvas.getContext('2d').getImageData(0, 0, width, height), text);
}
export function crossCheckPixels({ width, height, data: rgba }, text) {
  const gray = new Uint8ClampedArray(width * height);
  for (let i = 0; i < gray.length; i++)
    gray[i] = (rgba[4 * i] + 2 * rgba[4 * i + 1] + rgba[4 * i + 2]) / 4;
  const bitmap = new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(gray, width, height)));
  try {
    return new QRCodeReader().decode(bitmap).getText() === text;
  } catch {
    return false;
  }
}
