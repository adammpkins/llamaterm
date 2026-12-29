<script setup lang="ts">
import { onMounted, ref } from 'vue'

// The font draws ":llama:" as a small llama. It blinks once, when it is there.
const ready = ref(false)
onMounted(async () => {
  await document.fonts.load("2.5rem 'Heavy Lids Dusk'", ':llama:').catch(() => [])
  ready.value = true
})
</script>

<template>
  <div role="status">
    <span class="sr-only">A llama. It is not amused.</span>
    <p class="typed-llama" :data-ready="ready" aria-hidden="true">:llama:</p>
  </div>
</template>

<style>
@import '../styles/heavy-lids.css';
</style>

<style scoped>
.typed-llama {
  height: 3.5rem;
  padding: 0.25rem 0.75rem;
  font-family: 'Heavy Lids Dusk';
  font-size: 2.5rem;
  line-height: 3rem;
  font-variation-settings: 'LIDS' 0;
  visibility: hidden;
}

.typed-llama[data-ready='true'] {
  visibility: visible;
  animation: typed-llama-blink 420ms 700ms ease-in-out;
}

@keyframes typed-llama-blink {
  35%,
  50% {
    font-variation-settings: 'LIDS' 100;
  }
}

@media (prefers-reduced-motion: reduce) {
  .typed-llama[data-ready='true'] {
    animation: none;
  }
}
</style>
