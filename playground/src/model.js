import { makeQr, makeQrSvgString, qrCapacity, computeLayout } from 'qr-kit/core';
import { makeQrWithLogoSvg, fitQrLogo } from 'qr-kit/logo';
import { raster, verify, crossCheck } from './checks.js';
export const styles = ['Classic', 'Rounded', 'Duo', 'Logo'];
export const capacity = Object.fromEntries(
  ['L', 'M', 'Q', 'H'].map((eccLevel) => [eccLevel, qrCapacity({ eccLevel, maxVersion: 12 })]),
);
export function prepare({ value, ecc, size, quiet, fg, bg, accent, logo, dual, signal, progress }) {
  if (!value.trim()) throw Error('Enter a URL or text to generate a QR.');
  const bytes = new TextEncoder().encode(value);
  if (bytes.length > capacity[ecc])
    throw Error(
      'Remove ' + (bytes.length - capacity[ecc]) + ' UTF-8 bytes or change the correction level.',
    );
  const model = makeQr(value, { eccLevel: ecc, maxVersion: 12 });
  const { moduleSize: step } = computeLayout(model.size, size, 0, quiet);
  function variant(style) {
    const options = { size, quietZoneModules: quiet, fg, bg };
    if (style === 'Rounded') options.rounded = true;
    if (style === 'Duo' || style === 'Logo') options.fnColor = accent;
    const svg =
      style === 'Logo' ? makeQrWithLogoSvg(model, logo, options) : makeQrSvgString(model, options);
    return { value, bytes, model, options, svg, logo: style === 'Logo' ? logo : null };
  }
  let result;
  async function fit() {
    const item = variant('Logo');
    const solution = await fitQrLogo(model, logo, {
      ...item.options,
      signal,
      minLogoSize: 3,
      step: Math.max(1, Math.floor(size / 256)),
      verify: async (svg, px) => {
        progress(px);
        await new Promise((resolve) => requestAnimationFrame(resolve));
        signal.throwIfAborted();
        const canvas = await raster(svg, size);
        return verify(canvas, bytes) && (!dual || crossCheck(canvas, value));
      },
    });
    const { logoSize, logoPadding, svg, attempts } = solution;
    return { ...item, svg, attempts, dual, options: { ...item.options, logoSize, logoPadding } };
  }
  function resolve(name) {
    if (name !== 'Logo') return Promise.resolve(variant(name));
    return (result ??= fit());
  }
  return { model, variant, resolve, step };
}

export function sample({ value, model, options, logo }, lang) {
  const renderer = logo ? 'makeQrWithLogoSvg' : 'makeQrSvgString';
  const args = Object.entries(options).map(([k, v]) => k + ': ' + JSON.stringify(v));
  const rows = [];
  for (let i = 0; i < args.length; i += 2) rows.push('  ' + args.slice(i, i + 2).join(', ') + ',');
  const lines = [
    ...(logo
      ? [
          "import { makeQr } from 'qr-kit/core'",
          'import { makeQrWithLogoSvg }',
          "  from 'qr-kit/logo'",
        ]
      : ['import { makeQr, makeQrSvgString }', "  from 'qr-kit/core'"]),
    '',
    'const text = ' + JSON.stringify(value),
    'const qr = makeQr(text, {',
    "  eccLevel: '" + model.eccLevel + "', maxVersion: 12",
    '})',
    ...(logo ? ['const logo = ' + JSON.stringify(logo)] : []),
    'const svg = ' + renderer + '(qr, ' + (logo ? 'logo, ' : '') + '{',
    ...rows,
    '})',
  ];
  if (lang === 'React')
    lines.push(
      '',
      "const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)",
      'export default function Code() {',
      '  return <img src={src} alt="QR code" />',
      '}',
    );
  const text = lines.join('\n');
  return {
    text,
    preview: logo ? text.replace(JSON.stringify(logo), "'…' // included on copy") : text,
  };
}
