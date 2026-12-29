<script setup lang="ts">
import { useIntersectionObserver } from '@vueuse/core'
import { computed, ref } from 'vue'
import { useMotion } from '@/composables/useMotion'
import { profile } from '@/scene/stage'

// The upper edge of the ground: three rows in the style of the hero, moved by
// the compositor alone. Each strip repeats, so one period on it looks the same.
const HEIGHT = 120
const ROWS = [
  { period: 1100, crest: 78, amplitude: 13, seconds: 92, phase: [0.4, 2.2], fill: 'var(--footer-row-1)', back: false },
  { period: 1300, crest: 50, amplitude: 12, seconds: 72, phase: [3.1, 0.6], fill: 'var(--footer-row-2)', back: true },
  { period: 1500, crest: 22, amplitude: 10, seconds: 60, phase: [2.2, 5.1], fill: 'var(--footer-ground)', back: false },
] as const
// Enough for a 5120 pixel wide window plus the one period that scrolls past.
const WIDEST = 5120

const rows = ROWS.map((row) => {
  const width = WIDEST + row.period
  const points: string[] = []
  for (let x = 0; x <= width; x += 10) {
    const up = row.crest + row.amplitude * profile((2 * Math.PI * x) / row.period, [...row.phase])
    points.push(`${x} ${(HEIGHT - up).toFixed(1)}`)
  }
  const crest = `M${points.join('L')}`
  return { ...row, width, crest, shape: `${crest}V${HEIGHT + 1}H0Z` }
})

const root = ref<HTMLElement>()
const visible = ref(false)
useIntersectionObserver(root, ([entry]) => (visible.value = entry.isIntersecting))
const { moving } = useMotion()
const running = computed(() => visible.value && moving.value)
</script>

<template>
  <div ref="root" class="footer-waves" :data-running="running" aria-hidden="true">
    <svg
      v-for="row in rows"
      :key="row.period"
      :width="row.width"
      :height="HEIGHT"
      :style="{
        '--period': `${-row.period}px`,
        animationDuration: `${row.seconds}s`,
        animationDirection: row.back ? 'reverse' : 'normal',
        animationPlayState: running ? 'running' : 'paused',
      }"
    >
      <path :d="row.shape" :fill="row.fill" />
      <path :d="row.crest" fill="none" stroke="var(--footer-rim)" stroke-width="1.25" />
    </svg>
  </div>
</template>

<style scoped>
.footer-waves {
  position: relative;
  height: 120px;
  overflow: hidden;
}

svg {
  position: absolute;
  bottom: -1px;
  left: 0;
  max-width: none;
  animation: along linear infinite;
  filter: drop-shadow(0 -4px 9px rgb(12 6 22 / 0.4));
}

@keyframes along {
  to {
    transform: translateX(var(--period));
  }
}

@media (prefers-reduced-motion: reduce) {
  svg {
    animation: none;
  }
}
</style>
