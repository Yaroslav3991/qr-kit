// PDF.js is embedded as two compressed modules so non-PDF exports pay no parse cost.
let modules;
async function embedded(id) {
  const base64 = document.getElementById(id).textContent.trim();
  const packed = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate'));
  const url = URL.createObjectURL(
    new Blob([await new Response(stream).arrayBuffer()], { type: 'text/javascript' }),
  );
  try {
    return await import(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function loadPdfJs() {
  const [api, worker] = await Promise.all([embedded('pdfReader'), embedded('pdfWorker')]);
  // Register the bundled handler, avoiding cross-origin workers under file://.
  globalThis.pdfjsWorker = worker;
  return api;
}

export async function renderPdfRegion(file, layout, signal) {
  const pdfjs = await (modules ??= loadPdfJs());
  signal?.throwIfAborted();
  const data = new Uint8Array(await file.arrayBuffer());
  const task = pdfjs.getDocument({
    data,
    stopAtErrors: true,
    useSystemFonts: true,
    useWasm: false,
    isEvalSupported: false,
    verbosity: 0,
  });
  try {
    const pdf = await task.promise;
    const page = await pdf.getPage(1);
    const { qr } = layout;
    const media = page.getViewport({ scale: 1 });
    if (
      pdf.numPages !== 1 ||
      Math.abs(media.width - layout.page.width) > 0.001 ||
      Math.abs(media.height - layout.page.height) > 0.001
    )
      throw new Error('Unexpected PDF dimensions');
    signal?.throwIfAborted();
    // Render the actual content stream at 144 dpi. Crop at the requested print
    // coordinates and cap the crop size for unusually large custom sheets.
    const viewport = page.getViewport({ scale: Math.min(2, 2048 / qr.size) });
    const [left, top] = viewport.convertToViewportPoint(qr.x, qr.y + qr.size);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.ceil(qr.size * viewport.scale);
    const render = page.render({ canvas, viewport, transform: [1, 0, 0, 1, -left, -top] });
    const cancel = () => render.cancel();
    signal?.addEventListener('abort', cancel, { once: true });
    try {
      await render.promise;
    } finally {
      signal?.removeEventListener('abort', cancel);
    }
    return canvas;
  } finally {
    await task.destroy();
  }
}
