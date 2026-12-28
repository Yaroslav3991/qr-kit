import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildQrLink,
  QrInputTooLongError,
  makeQr,
  makeQrSvgString,
  qrCapacity,
  fitQrLogo,
  computeLayout,
  getLogoConstraints,
  makeQrWithLogoSvg,
  buildQrWithLogoSvgAsync,
  getModule,
  isFunctionModule,
} from 'qr-kit';
import { resolvePdfLayout, pdfLabels } from 'qr-kit/browser';
const logo = 'data:image/png;base64,AA==';
const model = makeQr('https://example.org/?q=abc');
test('byte capacity agrees with the encoder across all 48 settings', () => {
  for (const eccLevel of ['L', 'M', 'Q', 'H'])
    for (let maxVersion = 1; maxVersion <= 12; maxVersion++) {
      const opts = { eccLevel, maxVersion },
        cap = qrCapacity(opts);
      assert.equal(makeQr('x'.repeat(cap), opts).version, maxVersion);
      assert.throws(
        () => makeQr('x'.repeat(cap + 1), opts),
        (e) => e.maxBytes === cap,
      );
    }
  assert.equal(qrCapacity(), 106);
});
test('Link Builder and encoder agree when the encoder byte budget is passed explicitly', () => {
  const data = { baseUrl: 'https://example.org', payload: { message: 'x'.repeat(58) } };
  const options = { eccLevel: 'M', maxVersion: 6 };
  const budget = qrCapacity(options);
  const defaults = buildQrLink(data);
  assert.equal(budget, 106);
  assert.equal(Buffer.byteLength(defaults.qrUrl, 'utf8'), 114);
  assert.equal(defaults.trimmed, false);
  assert.throws(() => makeQr(defaults.qrUrl), {
    name: 'QrInputTooLongError',
    byteLength: 114,
    maxBytes: budget,
    maxVersion: options.maxVersion,
    eccLevel: options.eccLevel,
  });
  assert.throws(() => makeQr(defaults.qrUrl, options), QrInputTooLongError);

  const result = buildQrLink({
    ...data,
    qrBudgetBytes: budget,
    trimKey: 'message',
    strategy: 'trim',
  });
  assert.equal(result.trimmed, true);
  assert.equal(result.removed, false);
  assert.equal(result.fullUrl, defaults.fullUrl);
  assert.equal(Buffer.byteLength(result.qrUrl, 'utf8'), budget);
  const qr = makeQr(result.qrUrl, options);
  assert.equal(qr.version, options.maxVersion);
  assert.equal(qr.eccLevel, options.eccLevel);
  assert.equal(qr.size, 41);
});
test('quiet zone is in whole modules and rejects clipping', () => {
  for (const side of [21, 29, 65])
    for (const size of [128, 256, 512]) {
      const { moduleSize, quietLeft } = computeLayout(side, size, 0, 4);
      assert(quietLeft >= 4 * moduleSize);
      assert(quietLeft + side * moduleSize <= size - 4 * moduleSize);
    }
  assert.throws(() => computeLayout(21, 20, 0), RangeError);
  assert.throws(() => computeLayout(21, 50, 16), RangeError);
});
test('rounded modules and accent can be used together', () => {
  const svg = makeQrSvgString(model, { rounded: true, fnColor: '#234' });
  assert.match(svg, /fill="#234"/);
  assert.match(svg, /a[0-9]/);
});
test('fitting checks actual candidates in descending order, including padding', async () => {
  const seen = [];
  const result = await fitQrLogo(model, logo, {
    size: 128,
    margin: 16,
    logoPadding: 1,
    verify: async (svg, px) => {
      seen.push(px);
      assert.equal(Number(svg.match(/<image [^>]*width="([\d.]+)"/)[1]), px);
      return px <= 10;
    },
  });
  assert.equal(result.logoSize, 10);
  assert.equal(result.attempts, seen.length);
  assert(result.coverageFraction <= 0.06);
  assert.equal(seen[0], getLogoConstraints(model, 128, 16, undefined, 1).maxLogoSize);
  assert(seen.every((x, i) => !i || x === seen[i - 1] - 1));
});
test('a failed or cancelled scan never returns a logo', async () => {
  await assert.rejects(fitQrLogo(model, logo, { verify: () => false }), { name: 'QrLogoFitError' });
  await assert.rejects(fitQrLogo(model, logo, { verify: () => ({}) }), /boolean/);
  const controller = new AbortController();
  await assert.rejects(
    fitQrLogo(model, logo, {
      signal: controller.signal,
      verify: () => {
        controller.abort();
        return true;
      },
    }),
    { name: 'AbortError' },
  );
});
test('PDF layout respects coordinates and checks boundaries', () => {
  const data = { page: { width: 420, height: 600 }, qr: { size: 200, x: 0, y: 400 } };
  assert.deepEqual(resolvePdfLayout(data), data);
  assert.throws(() => resolvePdfLayout({ ...data, qr: { ...data.qr, x: 221 } }), RangeError);
  assert.throws(() => resolvePdfLayout({ ...data, page: { width: NaN, height: 600 } }), RangeError);
});

test('a large search step tries the minimum, and rejects invisible logos', async () => {
  const tested = [];
  const result = await fitQrLogo(model, logo, {
    minLogoSize: 4,
    step: 1000,
    verify: (_, px) => {
      tested.push(px);
      return px === 4;
    },
  });
  assert.deepEqual(tested, [getLogoConstraints(model).maxLogoSize, 4]);
  assert.equal(result.logoSize, 4);
  const large = makeQr('q'.repeat(125), { maxVersion: 12 });
  assert.equal(large.version, 8);
  const ms = computeLayout(large.size, 256, 0, 4).moduleSize;
  await assert.rejects(fitQrLogo(large, logo, { verify: (_, px) => px <= ms * 5 }), {
    name: 'QrLogoFitError',
  });
});
test('link trimming finds the longest code-point prefix even with escaped padding', () => {
  const baseUrl = 'https://example.org/?ref=1#tab';
  const points = Array.from('+/🎏abCD'.repeat(5));
  const options = { baseUrl, removeProtocol: false, trimKey: 'msg' };
  const ref = points.map(
    (_, i) =>
      buildQrLink({
        ...options,
        payload: { msg: points.slice(0, i + 1).join('') },
        qrBudgetBytes: 500,
      }).qrUrl,
  );
  for (let budget = 62; budget <= 113; budget++) {
    const data = buildQrLink({
      ...options,
      payload: { msg: points.join('') },
      qrBudgetBytes: budget,
    });
    const expected = ref.filter((link) => Buffer.byteLength(link) <= budget).at(-1);
    if (expected) assert.equal(data.qrUrl, expected);
  }
});
test('PDF labels fit beside a tall QR or fail explicitly', () => {
  const layout = { page: { width: 400, height: 200 }, qr: { size: 200, x: 0, y: 0 } };
  const [label] = pdfLabels({ ...layout, title: 'Verified' });
  assert(label.x >= 200 && label.x + label.width <= 400);
  assert.throws(
    () => pdfLabels({ ...layout, page: { width: 200, height: 200 }, title: 'No room' }),
    RangeError,
  );
  assert.deepEqual(pdfLabels({ ...layout, title: '' }), []);
});

test('Q and H report exact limits and render a larger starting logo', () => {
  for (const [eccLevel, v1, v6, v12] of [
    ['Q', 11, 74, 203],
    ['H', 7, 58, 155],
  ]) {
    for (const [maxVersion, cap] of [
      [1, v1],
      [6, v6],
      [12, v12],
    ])
      assert.equal(qrCapacity({ eccLevel, maxVersion }), cap);
    const q = makeQr('x', { eccLevel });
    const opts = { size: 256, quietZoneModules: 10 };
    const { maxLogoSize, coverageFraction } = getLogoConstraints(q, opts);
    assert(coverageFraction > 0.06);
    assert.equal(
      makeQrWithLogoSvg(q, logo, { ...opts, logoSize: maxLogoSize }),
      makeQrWithLogoSvg(q, logo, opts),
    );
  }
});
test('module access cannot wrap to an adjacent row', () => {
  for (const fn of [getModule, isFunctionModule])
    for (const n of [-1, model.size, 1.2, NaN]) {
      assert.throws(() => fn(model, n, 0), RangeError);
      assert.throws(() => fn(model, 0, n), RangeError);
    }
});
test('XML controls are replaced, valid unicode is preserved', () => {
  const text = 'bad\u0000\u0001\ufffe\ud800🙂';
  for (const svg of [
    makeQrSvgString(model, { title: text }),
    makeQrWithLogoSvg(model, logo, { title: text }),
  ])
    assert(svg.includes('bad����🙂'));
});
test('aborting a data URL logo load rejects immediately', async () => {
  await assert.rejects(buildQrWithLogoSvgAsync(model, logo, { signal: AbortSignal.abort() }), {
    name: 'AbortError',
  });
});
test('PDF output normalizes tiny coordinates', () => {
  assert.equal(resolvePdfLayout({ qr: { x: 1e-7, y: 0, size: 128 } }).qr.x, 0);
});
