<script setup>
import { computed } from 'vue';
import { makeQr, makeQrSvgString, QrInputTooLongError } from 'qr-kit/core';

const props = defineProps({
  value: { type: String, required: true },
  alt: { type: String, default: 'QR code' },
});
const image = computed(() => {
  if (!props.value) return null;
  try {
    const model = makeQr(props.value, { maxVersion: 12 });
    const svg = makeQrSvgString(model, { size: 256, fnColor: '#234be3' });
    return { src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) };
  } catch (error) {
    if (error instanceof QrInputTooLongError) return { error: error.message };
    throw error;
  }
});
</script>

<template>
  <img v-if="image?.src" :src="image.src" :alt="alt" width="256" height="256" />
  <p v-else-if="image?.error" role="alert">{{ image.error }}</p>
</template>
