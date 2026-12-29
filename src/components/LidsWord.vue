<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useMotion } from '@/composables/useMotion'
import { drawGlyph, EM, type Pose, type Word } from '@/lib/lids'

/** How a letter stands: `up` in em, `shown` from 0 to 1. */
export interface Stand extends Pose { up?: number; shown?: number }

// A word in Heavy Lids that plays once and then rests, on a canvas. Its size is the
// font size around it; without motion it shows the end at once.
const props = defineProps<{ word: Word; seconds: number; play: (seconds: number, letter: number) => Stand }>()

/** Room around the word, and the line it stands on; units of the font. */
const MARGIN = 160
const [LOW, HIGH] = [-420, 1840]
/** Drawn this much larger than seen, so that slow edges move by small fractions of a pixel. */
const FINER = 2

/** The tests read the lids from the canvas. */
const canvas = ref<HTMLCanvasElement & { lids?: () => number[] }>()
const { moving } = useMotion()
let clock = 0
let last = 0
let frame = 0

function draw() {
  const context = canvas.value?.getContext('2d')
  if (!context) return
  const size = parseFloat(getComputedStyle(canvas.value!).fontSize)
  const scale = (size * Math.min(2, window.devicePixelRatio) * FINER) / EM
  const [width, height] = [props.word.width + 2 * MARGIN, HIGH - LOW]
  const [w, h] = [Math.round(width * scale), Math.round(height * scale)]
  if (canvas.value!.width !== w || canvas.value!.height !== h) Object.assign(canvas.value!, { width: w, height: h })
  context.setTransform(1, 0, 0, 1, 0, 0)
  context.clearRect(0, 0, w, h)
  props.word.glyphs.forEach((glyph, i) => {
    const stand = props.play(clock, i)
    context.globalAlpha = stand.shown ?? 1
    context.setTransform(w / width, 0, 0, -h / height, ((MARGIN + glyph.x) * w) / width, ((HIGH - (stand.up ?? 0) * EM) * h) / height)
    drawGlyph(context, glyph, stand)
  })
}

function tick(now: number) {
  // A long gap is a tab coming back.
  clock += last ? Math.min(0.1, (now - last) / 1000) : 0
  last = now
  draw()
  if (clock < props.seconds) frame = requestAnimationFrame(tick)
}

onMounted(() => {
  canvas.value!.lids = () => props.word.glyphs.map((_, i) => 100 * props.play(clock, i).lids)
  watch(
    moving,
    (moves) => {
      cancelAnimationFrame(frame)
      if (!moves) clock = props.seconds
      draw()
      if (clock < props.seconds) frame = requestAnimationFrame(tick)
    },
    { immediate: true },
  )
  window.addEventListener('resize', draw)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  window.removeEventListener('resize', draw)
})
</script>

<template>
  <span class="lids-word" aria-hidden="true" :style="{ width: `${word.width / EM}em` }">
    <canvas ref="canvas" :style="{ left: `${-MARGIN / EM}em`, bottom: `${LOW / EM}em`, width: `${(word.width + 2 * MARGIN) / EM}em`, height: `${(HIGH - LOW) / EM}em` }" />
  </span>
</template>

<style scoped>
/* A box from the line to the top of the tall letters; the canvas reaches beyond it. */
.lids-word {
  position: relative;
  display: inline-block;
  height: 0.77em;
  flex: none;
}

canvas {
  position: absolute;
  max-width: none;
  pointer-events: none;
}
</style>
