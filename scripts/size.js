import { build } from 'esbuild';
import { gzipSync } from 'node:zlib';
const entries = {
  encoder: "import {makeQr} from 'qr-kit';console.log(makeQr('demo'))",
  svg: "import {makeQr,makeQrSvgString} from 'qr-kit/core';console.log(makeQrSvgString(makeQr('demo')))",
  logo: "import {fitQrLogo} from 'qr-kit/logo';console.log(fitQrLogo)",
  react: "import QR from 'qr-kit/react';console.log(QR)",
  pdf: "import {buildQrPdfBytes} from 'qr-kit/browser';console.log(buildQrPdfBytes)",
};
for (const [name, contents] of Object.entries(entries)) {
  const result = await build({
    stdin: { contents, resolveDir: process.cwd() },
    format: 'esm',
    bundle: true,
    platform: 'browser',
    minify: true,
    write: false,
    external: ['react'],
  });
  const bytes = result.outputFiles[0].contents;
  console.log(name, bytes.length, 'bytes minified,', gzipSync(bytes).length, 'gzip');
}
