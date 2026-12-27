// Import from an App Router Server Component to keep the encoder on the server.
import { makeQr, makeQrPath, qrCapacity, utf8ByteLen } from 'qr-kit/core';

type Props = { value: string; label?: string };

export default function NextQr({ value, label = 'QR code' }: Props) {
  const options = { maxVersion: 12 };
  if (!value) return null;
  if (utf8ByteLen(value) > qrCapacity(options)) {
    return <p role="alert">Shorten the link to {qrCapacity(options)} bytes.</p>;
  }

  const path = makeQrPath(makeQr(value, options), { size: 256 });
  return (
    <svg role="img" aria-label={label} width="256" height="256" viewBox="0 0 256 256">
      <rect width="256" height="256" fill="#fff" />
      <path d={path} fill="#162140" />
    </svg>
  );
}
