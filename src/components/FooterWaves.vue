<script setup lang="ts">
import { useEventListener, useIntersectionObserver, useResizeObserver } from '@vueuse/core'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useMotion } from '@/composables/useMotion'
import { fitCanvas } from '@/lib/lids'
import type { Finale } from '@/scene/finale'
import { FRONT, heightAt, WATER, waterSize } from '@/scene/water'
import { createPainter, type Painter } from '@/scene/water-paint'

// The upper edge of the ground: three rows in the style of the hero. The home page
// ends with a word in them. Water and word share one canvas and one clock, so they
// never shift against each other.
const props = defineProps<{ word?: boolean }>()

/** The tests read the water from its element. */
type Probe = HTMLElement & { water?: { seconds: number; finale?: ReturnType<Finale['state']> } }

const root = ref<Probe>()
const canvas = ref<HTMLCanvasElement>()
/** As wide as the word; its place and size come from tokens.css. */
const place = ref<HTMLElement>()
const visible = ref(false)
const { moving, reduced } = useMotion()
const running = computed(() => visible.value && moving.value)

let painter: Painter | undefined
let box = { width: 0, height: 0, ratio: 1, left: 0, size: 0 }
let seconds = 0
let last = 0
let frame = 0
let finale: Finale | undefined
let wellInView = false
let pointer: PointerEvent | undefined

const surface = (x: number) => heightAt(FRONT, x, seconds, waterSize(box.width))

function measure() {
  const { width, height } = root.value!.getBoundingClientRect()
  box = { width, height, ratio: fitCanvas(canvas.value!, width, height), left: 0, size: 0 }
  if (place.value) {
    box.left = place.value.offsetLeft
    box.size = parseFloat(getComputedStyle(place.value).fontSize)
  }
  const style = getComputedStyle(root.value!)
  painter?.colors(WATER.map((row) => style.getPropertyValue(row.fill)), style.getPropertyValue('--footer-rim'))
  // The word finds its place on the water at once.
  move(3)
  draw()
}

function move(by: number) {
  if (finale) finale.step(by, box.left, box.size, surface)
}

function draw() {
  painter?.draw(box, seconds, finale?.poses(box.left, box.size) ?? [])
}

function tick(now: number) {
  frame = requestAnimationFrame(tick)
  if (last && now - last < (painter?.pace ?? 0) - 4) return
  // A long gap is a tab coming back.
  const by = last ? Math.min(0.1, (now - last) / 1000) : 0
  last = now
  seconds += by
  if (pointer && finale) {
    const at = root.value!.getBoundingClientRect()
    finale.disturb((pointer.clientX - at.left - box.left) / box.size, (at.bottom - pointer.clientY - FRONT.crest) / box.size)
  }
  pointer = undefined
  move(by)
  draw()
}

function run() {
  cancelAnimationFrame(frame)
  last = 0
  pointer = undefined
  if (running.value) frame = requestAnimationFrame(tick)
}

onMounted(() => {
  painter = createPainter(canvas.value!)
  // Without this the browser never gives it back.
  canvas.value!.addEventListener('webglcontextlost', (event) => event.preventDefault())
  canvas.value!.addEventListener('webglcontextrestored', () => {
    painter = createPainter(canvas.value!)
    measure()
  })
  root.value!.water = {
    get seconds() {
      return seconds
    },
    get finale() {
      return finale?.state()
    },
  }
  measure()
  watch(running, run, { immediate: true })
})
useResizeObserver(root, measure)
useIntersectionObserver(root, ([entry]) => (visible.value = entry.isIntersecting))
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  painter?.dispose()
})

// --- the word: fetched about one and a half screens ahead, asleep once well in view
const { stop } = useIntersectionObserver(
  place,
  async ([entry]) => {
    if (!entry.isIntersecting) return
    stop()
    const { createFinale } = await import('@/scene/finale').catch(() => ({ createFinale: undefined }))
    if (!createFinale || !place.value) return // The waves are a fine end too.
    finale = createFinale(!moving.value)
    measure()
    if (wellInView) finale.sink()
  },
  { rootMargin: '0px 0px 150% 0px' },
)
useIntersectionObserver(
  place,
  ([entry]) => {
    wellInView = entry.isIntersecting
    if (wellInView && moving.value) finale?.sink()
  },
  { rootMargin: '0px 0px -10% 0px', threshold: 1 },
)
watch(reduced, (calm) => {
  if (!calm) return
  finale?.sleep()
  draw()
})
useEventListener(window, ['pointermove', 'pointerdown'], (event: PointerEvent) => props.word && running.value && (pointer = event), { passive: true })
</script>

<template>
  <div ref="root" class="footer-waves" :class="{ 'with-word': word }" :data-running="running" aria-hidden="true">
    <canvas ref="canvas" />
    <div v-if="word" ref="place" class="finale" />
  </div>
</template>

<style scoped>
.footer-waves {
  position: relative;
  height: 120px;
  overflow: hidden;
  /* A hair over the ground, so that no seam shows between them. */
  margin-bottom: -1px;
}

.with-word {
  height: var(--finale-height);
}

canvas {
  display: block;
  position: absolute;
  top: 0;
  left: 0;
  max-width: none;
}

.finale {
  position: absolute;
  bottom: 0;
  left: calc(50% - var(--finale-size) * var(--finale-em) / 2);
  width: calc(var(--finale-size) * var(--finale-em));
  height: var(--finale-size);
  font-size: var(--finale-size);
  pointer-events: none;
}
</style>
