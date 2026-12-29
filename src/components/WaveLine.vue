<script setup lang="ts">
import { profile } from '@/scene/stage'

// One crest of the waves, drawn across the page as a quiet divider.
const points = Array.from({ length: 181 }, (_, i) => `${i * 16} ${(24 - 15 * profile((Math.PI * 2 * i) / 105, [0.4, 2.2])).toFixed(1)}`)
</script>

<template>
  <svg class="wave-line" viewBox="0 0 2880 48" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <path :d="`M${points.join('L')}`" />
  </svg>
</template>

<style scoped>
.wave-line {
  display: block;
  width: 100%;
  height: 48px;
  mask: linear-gradient(90deg, transparent, #000 25% 75%, transparent);
}

path {
  fill: none;
  stroke: var(--dusk-orchid);
  stroke-width: 1.25;
  opacity: 0.5;
}
</style>
