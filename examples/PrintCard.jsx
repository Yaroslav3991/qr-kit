import { useRef } from 'react';
import QRCodeGenerator from 'qr-kit/react';
import { downloadQrPdf } from 'qr-kit/browser';

export default function PrintCard({ value }) {
  const ref = useRef(null);
  function save() {
    if (ref.current)
      return downloadQrPdf({
        svgEl: ref.current,
        fileName: 'card.pdf',
        page: { width: 420, height: 600 },
        qr: { x: 110, y: 190, size: 200 },
        title: 'Scan to open',
        org: 'Design studio',
      });
  }
  return (
    <section>
      <QRCodeGenerator
        ref={ref}
        value={value}
        size={512}
        maxVersion={12}
        fnColor="#234be3"
        fallbackToL={false}
      />
      <button type="button" onClick={save}>
        Download PDF
      </button>
    </section>
  );
}
