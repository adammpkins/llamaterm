<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { llamaArt } from '@/content/llama'
import { cssTime } from '@/lib/cssTime'
import { useReducedMotion } from '@/composables/useReducedMotion'

const PIECES = 14
const PLAYED_KEY = 'lt-llama-assembled'
// Rows of the art that hold the eyes.
const EYE_ROWS = [3, 4, 5, 6]

const rows = llamaArt.split('\n')
const columns = Math.max(...rows.map((row) => row.length))

// An eye is a solid run with face shading on both sides; the outline has space
// on one side, so it never matches.
const eyeCells = new Set<string>()
for (const y of EYE_ROWS) {
  for (const match of rows[y].matchAll(/(?<=[:-]{2})[#%*+=]*[#%][#%*+=]*(?=[:-]{2})/g)) {
    for (let i = 0; i < match[0].length; i++) eyeCells.add(`${match.index + i},${y}`)
  }
}

function layer(pick: (char: string, x: number, y: number) => string) {
  return rows.map((row, y) => [...row].map((char, x) => pick(char, x, y)).join('')).join('\n')
}

const isEye = (x: number, y: number) => eyeCells.has(`${x},${y}`)
// The light characters fill the face; dimming them lets the dense ones draw it.
const isFill = (char: string) => ':-=.'.includes(char)
const face = layer((char, x, y) => (isEye(x, y) || isFill(char) ? ' ' : char))
const fill = layer((char, x, y) => (!isEye(x, y) && isFill(char) ? char : ' '))
const eyes = layer((char, x, y) => (isEye(x, y) ? char : ' '))
const lids = layer((_, x, y) => (isEye(x, y) ? (y === 4 ? '-' : ':') : ' '))

// Fixed scatter, so every visit assembles the same way.
const scatter = (n: number) => {
  const value = Math.sin(n * 12.9898) * 43758.5453
  return value - Math.floor(value)
}
const pieces = Array.from({ length: PIECES }, (_, piece) => ({
  text: layer((char, x, y) => (Math.floor(scatter(x * 131 + y * 17 + 1) * PIECES) === piece ? char : ' ')),
  style: {
    '--dx': `${(scatter(piece + 2) - 0.5) * 22}%`,
    '--dy': `${(scatter(piece + 40) - 0.5) * 26}%`,
    animationDelay: `calc(var(--duration-assemble) * ${(scatter(piece + 80) * 0.25).toFixed(3)})`,
  },
}))

const reducedMotion = useReducedMotion()
const assembling = ref(!reducedMotion.value && !sessionStorage.getItem(PLAYED_KEY))
const blinking = ref(false)
const root = ref<HTMLElement>()
let blinkTimer: number | undefined
let openTimer: number | undefined
let doneTimer: number | undefined

function blink() {
  if (reducedMotion.value || assembling.value || document.hidden) return
  blinking.value = true
  window.clearTimeout(openTimer)
  openTimer = window.setTimeout(() => (blinking.value = false), 160)
}

function scheduleBlink() {
  blinkTimer = window.setTimeout(
    () => {
      blink()
      scheduleBlink()
    },
    20000 + Math.random() * 20000,
  )
}

onMounted(() => {
  if (assembling.value) {
    sessionStorage.setItem(PLAYED_KEY, '1')
    const total = cssTime(root.value!, '--duration-assemble', 1500)
    doneTimer = window.setTimeout(() => (assembling.value = false), total * 1.02)
  }
  scheduleBlink()
})

onBeforeUnmount(() => {
  window.clearTimeout(blinkTimer)
  window.clearTimeout(openTimer)
  window.clearTimeout(doneTimer)
})

const showPieces = computed(() => assembling.value && !reducedMotion.value)
</script>

<template>
  <div
    ref="root"
    class="llama"
    role="img"
    aria-label="ASCII art of a llama above the word LlamaTerm"
    :data-assembling="showPieces"
    :style="{ '--columns': columns }"
    @pointerenter="blink"
  >
    <div class="dawn" :class="{ rising: showPieces }" aria-hidden="true" />
    <div class="art" aria-hidden="true">
      <template v-if="showPieces">
        <pre v-for="(piece, i) in pieces" :key="i" class="piece" :style="piece.style">{{ piece.text }}</pre>
      </template>
      <template v-else>
        <pre>{{ face }}</pre>
        <pre class="fill">{{ fill }}</pre>
        <pre :style="{ opacity: blinking ? 0 : 1 }" data-testid="llama-eyes">{{ eyes }}</pre>
        <pre :style="{ opacity: blinking ? 1 : 0 }">{{ lids }}</pre>
      </template>
    </div>
  </div>
</template>

<style scoped>
.llama {
  position: relative;
  container-type: inline-size;
  width: 100%;
}

.art {
  display: grid;
  overflow: hidden;
}

pre {
  grid-area: 1 / 1;
  margin: 0;
  width: max-content;
  justify-self: center;
  /* A monospace cell is 0.6em wide, so this fits the widest row to the box. */
  font-size: min(0.875rem, calc(98cqw / (var(--columns) * 0.6)));
  line-height: 1.15;
  color: transparent;
  background: linear-gradient(var(--llama-1), var(--llama-2), var(--llama-3), var(--llama-4), var(--llama-5));
  -webkit-background-clip: text;
  background-clip: text;
}

.fill {
  opacity: var(--llama-fill-opacity);
}

.piece {
  animation: assemble calc(var(--duration-assemble) * 0.75) var(--ease-standard) both;
}

@keyframes assemble {
  from {
    opacity: 0;
    transform: translate(var(--dx), var(--dy));
  }
}

.dawn {
  position: absolute;
  inset: 0;
  background: radial-gradient(closest-side, var(--llama-glow), transparent);
}

.rising {
  animation: rise var(--duration-assemble) var(--ease-standard) both;
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(18%);
  }
}

@media (forced-colors: active) {
  pre {
    color: CanvasText;
    background: none;
  }
}
</style>
