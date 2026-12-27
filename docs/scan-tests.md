# When does a logo stop scanning?

A logo can cover data cells, and the backing behind it can hide even more. On a grid 75 pixels wide, an 18 px image occupies 5.76% of the square. Four pixels of padding on each side increase the covered square to 26 × 26 px, or 12.02%. Error correction works on codewords. The fraction of covered pixels alone cannot establish readability.

## Reproduce the measurements

Run `npm ci` and `npm run test:interop`. The tests use synthetic inputs. The references are qrcode 1.5.4, jsQR 1.4.0, @zxing/library 0.21.3 and @resvg/resvg-js 2.6.2.

### Matrix checks

[verify.mjs](../tests/interop/verify.mjs) tests three lengths for each supported version and level plus 48 other cases, including multilingual text, emoji and a null byte. It reads the selected mask and asks the reference to encode the same bytes using that mask. The test compares the matrix and reserved cells. ZXing reads the matrix, and jsQR reads an independent black-and-white raster. An additional 48 overflow checks exercise the byte limits.

In the local 3.0 run all 192 matrices and all 192 byte sequences matched. A second sweep matched the version, matrix and reserved cells for each of 1,012 input lengths across the four levels. Five symbols had a lower penalty available under the reference scorer. This test permits different mask choices. Compare payload bytes when reviewing renderer or mask changes.

### Logo checks

[Reproduce the 29 px and 28 px comparison](one-pixel/) with original PNGs and a standalone decoder check.

[logos.mjs](../tests/interop/logos.mjs) uses a fixed blue test mark, a 16 px margin, maximum-length ASCII inputs and sizes of 128, 256 and 512 px. It covers versions 1–12 at L, M, Q and H. The default `fitQrLogo` search checks every smaller integer size until the supplied verifier succeeds. A fresh raster of the returned SVG must contain blue artwork and decode correctly.

| Local 3.0 measurement | Result |
| --- | ---: |
| Candidates accepted using jsQR | 144 / 144 |
| Accepted candidates also read by ZXing, without further adjustment | 129 / 144 |
| Requiring both readers during selection | 138 / 144 |

The stricter search recovered nine cases by reducing the logo. It rejected M v12 at 512 px, Q v1 at 256 and 512 px, Q v7 at 512 px and H v6 at 256 and 512 px. The second reader is a selection criterion in the final row. Neither reader is an independent validation set for that row.

### Apply the result

1. Use the [playground](../playground/index.html) with your own public sample and artwork. It defaults to a four-module quiet zone, unlike the fixed-pixel stress test.
2. Select **Logo**. The browser rasterizes each candidate and requires the original bytes from jsQR. Enable ZXing for a second text comparison. For responsive editing, the playground uses 1–4 px steps and a minimum size of 3 px. The library defaults to a 1 px step.
3. Review the reduced and blurred samples separately. Decode the actual export and test a physical proof using the phones, distance and lighting of the intended audience.

These are finite regression checks with specific decoders and one mark. They do not predict a device success rate. The browser uses Canvas and luminance conversion. The stress test uses resvg and the green channel for the second reader, so numerical outcomes can differ.

## Saved-file checks

The Playwright suite generates files for every combination of four levels and four formats. The playground reads the finished file before handing it to the browser. A wrong but valid PNG and a PDF with a 5 pt code must both be blocked. A separate delayed PNG case checks that editing content cannot download an old QR.

For an independent pass, run `npm run test:files` after `npm run test:browser`. [files.py](../tests/interop/files.py) renders the complete PDF page with Poppler at 144 dpi and the saved SVG with resvg. OpenCV reads those rasters and the downloaded PNG and JPEG files. It compares the decoded URL with the expected URL for the selected level.
