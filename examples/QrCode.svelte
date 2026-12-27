<script>
  import { makeQr, makeQrSvgString, QrInputTooLongError } from 'qr-kit/core';

  let { value, alt = 'QR code' } = $props();
  const image = $derived.by(() => {
    if (!value) return null;
    try {
      const model = makeQr(value, { maxVersion: 12 });
      const svg = makeQrSvgString(model, { size: 256, fnColor: '#234be3' });
      return { src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) };
    } catch (error) {
      if (error instanceof QrInputTooLongError) return { error: error.message };
      throw error;
    }
  });
</script>

{#if image?.src}
  <img src={image.src} {alt} width="256" height="256" />
{:else if image?.error}
  <p role="alert">{image.error}</p>
{/if}
