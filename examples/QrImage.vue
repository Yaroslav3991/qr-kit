<script setup>
import { computed } from 'vue';
import { makeQr, makeQrSvgString } from 'qr-kit/core';

const props = defineProps({ value: { type: String, required: true } });
const image = computed(() => {
  try {
    const model = makeQr(props.value, { maxVersion: 12 });
    const svg = makeQrSvgString(model, { size: 512, fnColor: '#234be3' });
    return { src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) };
  } catch (error) {
    return { error: error.message };
  }
});
</script>

<template>
  <img v-if="image.src" :src="image.src" alt="QR code" width="256" height="256" />
  <p v-else role="alert">{{ image.error }}</p>
</template>
