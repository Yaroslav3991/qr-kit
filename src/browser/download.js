import { verifyQrExport } from './verify.js';
/** Start a download while the document owns the temporary object URL. */
export function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  try {
    document.body.appendChild(a);
    a.click();
  } finally {
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
}

export async function saveOutput(blob, name, verification) {
  if (verification !== undefined) await verifyQrExport(blob, verification);
  verification?.signal?.throwIfAborted();
  downloadBlob(blob, name);
}
