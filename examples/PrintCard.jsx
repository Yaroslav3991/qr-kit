'use client';

import { useState } from 'react';
import QRCodeGenerator from 'qr-kit/react';
import { downloadQrPdf } from 'qr-kit/browser';

export default function PrintCard({ value }) {
  const [svg, setSvg] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  async function save() {
    if (!svg || saving) return;
    setSaving(true);
    setError('');
    try {
      await downloadQrPdf({
        svgEl: svg,
        fileName: 'card.pdf',
        page: { width: 420, height: 600 },
        qr: { x: 110, y: 190, size: 200 },
        title: 'Scan to open',
        org: 'Design studio',
      });
    } catch (err) {
      setError(err.message || 'Could not export the PDF.');
    } finally {
      setSaving(false);
    }
  }
  return (
    <section>
      <QRCodeGenerator
        ref={setSvg}
        value={value}
        size={512}
        maxVersion={12}
        fnColor="#234be3"
        fallbackToL={false}
      />
      <button type="button" disabled={!svg || saving} onClick={save}>
        {saving ? 'Saving…' : 'Download PDF'}
      </button>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
