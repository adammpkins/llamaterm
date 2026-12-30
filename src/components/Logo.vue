<script setup lang="ts">
// The only place the logo image is referenced. The files are the brand's round badge
// at the sizes the mark has in tokens.css, for screens of one, two and three pixels
// per CSS pixel; scripts/export-mark.py makes them.
const files = import.meta.glob<string>('@/assets/logo/mark-*.png', { eager: true, query: '?url&no-inline', import: 'default' })
const sources = Object.entries(files).map(([path, url]) => ({ url, width: Number(/(\d+)\.png/.exec(path)![1]) }))
const srcset = sources.map(({ url, width }) => `${url} ${width}w`).join(', ')
const { size = '(width < 48rem) 42px, 48px' } = defineProps<{ size?: string }>()
</script>

<template>
  <!-- As an object, or Vue sets sizes a second time when it takes the page over and the browser picks the file again. -->
  <img :src="sources[0].url" :srcset="srcset" v-bind="{ sizes: size }" alt="" width="48" height="48" class="mark" />
</template>

<style scoped>
.mark {
  width: var(--mark, var(--mark-header));
  height: auto;
  aspect-ratio: 1;
  flex: none;
}
</style>
