# One pixel changed the scan result

The two **original 256 × 256 PNGs** encode the same URL, `https://example.org/?q=abcdefghi`. Both use QR version 2, error correction L and the same synthetic logo. The files come from the qr-kit 3.0.0 [logo test](https://github.com/Yaroslav3991/qr-kit/blob/v3.0.0/tests/interop/logos.mjs).

## Reproduce in Node.js

Extract the archive. From its folder, run these commands with Node 22 and npm.

```sh
npm install --ignore-scripts --no-save pngjs@5.0.0 jsqr@1.4.0 @zxing/library@0.21.3
node verify.cjs
```

| Original file | jsQR 1.4.0 | ZXing JS 0.21.3 |
| --- | --- | --- |
| logo-29.png | Original URL | ChecksumException |
| logo-28.png | Original URL | Original URL |

The verifier uses the same protocol as the release test. jsQR reads the RGBA image. ZXing JS uses the green channel as luminance and its hybrid binarizer. Each decoded string is compared with the expected URL. A reader using another preprocessor can give different results. Test the original PNGs. Social cards, screenshots, cameras and printed samples may change the pixels.

Across 144 synthetic cases with one blue logo, jsQR accepted all fitted results. ZXing also read 129 of those results. Requiring both readers when fitting raised the count to 138, with six explicit rejections. These measurements describe a specific test suite, not the performance of real phones.

[Method and limitations](https://github.com/Yaroslav3991/qr-kit/blob/v3.0.0/docs/scan-tests.md) · [Interactive playground](https://yaroslav3991.github.io/qr-kit/) · [Source](https://github.com/Yaroslav3991/qr-kit) · [npm](https://www.npmjs.com/package/qr-kit)
