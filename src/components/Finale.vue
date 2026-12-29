<script setup lang="ts">
import { useEventListener, useIntersectionObserver, useResizeObserver } from '@vueuse/core'
import { nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useMotion } from '@/composables/useMotion'
import type { Letter } from '@/lib/heavy-lids'
import type { Water } from './FooterWaves.vue'

// The end of the home page falls asleep. The word stands in the footer's water;
// whoever comes near wakes a few letters, which would rather not.
// Its width is --finale-em in tokens.css, which reserves the space.
const TEXT = "That's all."
const props = defineProps<{ water: Water; running: boolean }>()

const FLEECE = 80
const TIDE = 32
// A change of axes redraws a letter. The tide moves less than 2 px a second, so
// it needs few steps; waking letters get one per frame of a 60 Hz screen.
const TIDE_EVERY_MS = 100
const STEP_MS = 16
/** From a letter's box to its feet, plus how deep they stand in the water; in em.
 *  Deeper would hide the closed lids. */
const DEPTH = 0.17 + 0.09
/** Most letters have no lids: awake, each one also lifts itself a little. */
const LIFT = 0.055
/** How far a pointer is felt, in em. */
const REACH = 0.95
/** Quickness of a critically damped spring, so nothing ever overshoots. */
const WAKE = 9
const DOZE = 2.3
const SINK = { quickness: 4, lasts: 1900 }

const { paused, reduced } = useMotion()
const word = ref<HTMLElement>()
const letters = shallowRef<Letter[]>([])

interface Sleeper { element: HTMLElement; letter: Letter; awake: number; speed: number; want: number; until: number; water: number; axes: string; lift: string }
let sleepers: Sleeper[] = []
let size = 0
let left = 0
let sunk = false
let sinkingUntil = 0
let frame = 0
let last = 0
let lastTide = 0
let tide = { amount: 0, turn: 0 }
let pointer: PointerEvent | undefined

// --- the font comes when the end is about one and a half screens away
const { stop: stopWaiting } = useIntersectionObserver(
  word,
  async ([entry]) => {
    if (!entry.isIntersecting) return
    stopWaiting()
    try {
      const { loadHeavyLids, splitLetters } = await import('@/lib/heavy-lids')
      await loadHeavyLids(TEXT)
      if (!word.value) return
      letters.value = splitLetters(TEXT)
    } catch {
      return // The waves are a fine end too.
    }
    await nextTick()
    const awake = still() ? 0 : 1
    sunk = !awake
    sleepers = [...word.value!.children].map((element, i) => ({
      element: element as HTMLElement, letter: letters.value[i], awake, speed: 0, want: awake, until: Infinity, water: 0, axes: '', lift: '',
    }))
    measure()
    if (inView) sink()
  },
  { rootMargin: '0px 0px 150% 0px' },
)

const still = () => paused.value || reduced.value

// --- lids sink from left to right, once, when the word is well in view
let inView = false
useIntersectionObserver(word, ([entry]) => (inView = entry.isIntersecting) && sink(), { rootMargin: '0px 0px -10% 0px', threshold: 1 })
function sink() {
  if (sunk || !sleepers.length || still()) return
  sunk = true
  const now = performance.now()
  sleepers.forEach((sleeper, i) => (sleeper.until = now + (SINK.lasts * i) / sleepers.length))
  sinkingUntil = now + SINK.lasts + 1500
}

function measure() {
  if (!word.value) return
  size = parseFloat(getComputedStyle(word.value).fontSize)
  left = word.value.offsetLeft
  draw(true)
}
useResizeObserver(word, measure)

function draw(withTide: boolean) {
  const { height, travel } = props.water
  if (withTide) {
    // The font's own tide runs along at the speed of the wave in front.
    tide = { amount: reduced.value ? 0 : TIDE, turn: ((travel() / size) * 2 * Math.PI) / 1.4 }
  }
  for (const sleeper of sleepers) {
    const { element, letter } = sleeper
    if (withTide) sleeper.water = height(left + (letter.x + letter.width / 2) * size)
    const lift = `translateY(${((DEPTH - LIFT * sleeper.awake) * size - sleeper.water).toFixed(1)}px)`
    if (lift !== sleeper.lift) element.style.transform = sleeper.lift = lift
    const angle = letter.phase - tide.turn
    const axes = `'FLCE' ${FLEECE}, 'LIDS' ${Math.round(100 * (1 - sleeper.awake))}, 'TIDE' ${Math.round(tide.amount * Math.cos(angle))}, 'SWEL' ${Math.round(tide.amount * Math.sin(angle))}`
    if (axes !== sleeper.axes) element.style.fontVariationSettings = sleeper.axes = axes
  }
}

function tick(now: number) {
  frame = requestAnimationFrame(tick)
  if (now - last < STEP_MS - 3) return
  const seconds = Math.min(0.05, (now - (last || now)) / 1000)
  last = now
  if (pointer) disturb(pointer, now)
  pointer = undefined
  for (const sleeper of sleepers) {
    if (now > sleeper.until) sleeper.want = 0
    const quickness = sleeper.want > sleeper.awake ? WAKE : now < sinkingUntil ? SINK.quickness : DOZE
    sleeper.speed += (quickness ** 2 * (sleeper.want - sleeper.awake) - 2 * quickness * sleeper.speed) * seconds
    sleeper.awake = Math.min(1, Math.max(0, sleeper.awake + sleeper.speed * seconds))
  }
  const withTide = now - lastTide >= TIDE_EVERY_MS - 2
  if (withTide) lastTide = now
  draw(withTide)
}

watch(
  () => props.running,
  (running) => {
    cancelAnimationFrame(frame)
    last = 0
    pointer = undefined
    if (running) frame = requestAnimationFrame(tick)
  },
  { immediate: true },
)
watch(reduced, (calm) => {
  if (!calm) return
  sunk = true
  for (const sleeper of sleepers) Object.assign(sleeper, { awake: 0, speed: 0, want: 0 })
  draw(true)
})
onBeforeUnmount(() => cancelAnimationFrame(frame))

// --- waking: a pointer that moves, or a tap
function disturb(event: PointerEvent, now: number) {
  if (!sunk || !sleepers.length) return
  const box = word.value!.getBoundingClientRect()
  const x = (event.clientX - box.left) / size
  // The middle of the small letters.
  const y = (event.clientY - box.bottom + 50) / size + 0.25
  if (Math.abs(y) > 2 * REACH) return
  for (const sleeper of sleepers) {
    const { letter } = sleeper
    const nearness = Math.exp(-(((x - letter.x - letter.width / 2) ** 2 + y ** 2) / REACH ** 2))
    if (nearness < 0.06 || now < sleeper.until - 1600) continue
    sleeper.want = Math.max(now < sleeper.until ? sleeper.want : 0, nearness)
    sleeper.until = now + 700 + 800 * nearness
  }
}
useEventListener(window, ['pointermove', 'pointerdown'], (event: PointerEvent) => props.running && (pointer = event), { passive: true })
</script>

<template>
  <p ref="word" class="finale">
    <span v-for="(letter, i) in letters" :key="i" :class="{ alt: letter.alt }" :style="{ marginLeft: `${letter.gap}em` }">{{ letter.text }}</span>
  </p>
</template>

<style scoped>
.finale {
  position: absolute;
  bottom: 0;
  left: calc(50% - var(--finale-size) * var(--finale-em) / 2);
  width: calc(var(--finale-size) * var(--finale-em));
  height: var(--finale-size);
  font-family: 'Heavy Lids Dusk';
  font-size: var(--finale-size);
  line-height: 1;
  white-space: pre;
  pointer-events: none;
  user-select: none;
}

/* Each letter stands on the bottom edge; the script lifts it onto the water. */
.finale > span {
  display: inline-block;
}

.finale > .alt {
  font-feature-settings: 'ss02';
}
</style>
