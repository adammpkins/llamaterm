<script setup lang="ts">
import { Pause, Play } from '@lucide/vue'
import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useMotion } from '@/composables/useMotion'
import type { SceneHandle } from '@/scene/scene'
import { css, layoutStage, NIGHT, type StageLayout } from '@/scene/stage'
import HeroStill from './HeroStill.vue'

// Fills the space its parent gives it. The element with data-stage beside it says
// where the llama stands: beside the text, or in the space below it.
const INTRO_MS = 1500
/** A frame this slow, on average over a second, costs one step of quality. */
const SLOW_MS = 21
const HOPELESS_MS = 90
const WATCH_FRAMES = 60

/** The tests read the scene from its element. */
type Probe = HTMLElement & { scene?: SceneHandle }

const root = ref<Probe>()
const host = ref<HTMLElement>()
const layout = shallowRef<StageLayout>()
const live = ref(false)
const { paused, reduced, moving } = useMotion()

let scene: SceneHandle | undefined
let generation = 0
let frame = 0
let onScreen = true
let sizes: ResizeObserver | undefined
let visibility: IntersectionObserver | undefined
let timer: number | undefined
const mountedAt = performance.now()

const hero = () => root.value!.parentElement!

function measure() {
  const box = root.value!.getBoundingClientRect()
  const space = hero().querySelector('[data-stage]')!.getBoundingClientRect()
  const beside = getComputedStyle(root.value!).getPropertyValue('--stage-beside').trim() === '1'
  const width = Math.round(box.width)
  const height = Math.round(box.height)
  const next = layoutStage(width, height, beside ? height : Math.round(space.height), Math.round(space.left - box.left + space.width / 2))
  if (JSON.stringify(next) === JSON.stringify(layout.value)) return
  layout.value = next
  scene?.resize(next)
}

let last = 0
let slow = { frames: 0, spent: 0 }
function tick(now: number) {
  frame = requestAnimationFrame(tick)
  const spent = last ? now - last : 16
  last = now
  // A long gap is a tab coming back, not a slow scene.
  if (spent < 250) {
    slow.frames++
    slow.spent += spent
    if (slow.frames === WATCH_FRAMES) {
      const average = slow.spent / slow.frames
      slow = { frames: 0, spent: 0 }
      // With nothing left to lower, a good still beats a slide show.
      if (average > SLOW_MS && !scene!.lower() && average > HOPELESS_MS) return stop()
    }
  }
  scene!.step(Math.min(spent, 50) / 1000)
}

function run() {
  cancelAnimationFrame(frame)
  last = 0
  slow = { frames: 0, spent: 0 }
  if (scene && moving.value && onScreen && !document.hidden) frame = requestAnimationFrame(tick)
}

async function start() {
  if (scene || !moving.value || !window.WebGL2RenderingContext) return
  const mine = ++generation
  // Loaded on demand, so three.js never competes with the first paint.
  const { createScene } = await import('@/scene/scene')
  const wait = INTRO_MS - (performance.now() - mountedAt)
  if (wait > 0) await new Promise((resolve) => window.setTimeout(resolve, wait))
  if (mine !== generation || !host.value || !layout.value || !moving.value) return

  const canvas = document.createElement('canvas')
  canvas.className = 'hero-live block size-full'
  try {
    scene = createScene(canvas, layout.value)
  } catch {
    return
  }
  canvas.addEventListener('webglcontextlost', lost)
  host.value.appendChild(canvas)
  root.value!.scene = scene
  scroll()
  await nextTick()
  live.value = true
  run()
}

// Only for the canvas in use: throwing a scene away loses its context too.
function lost(event: Event) {
  if (event.target === host.value?.firstChild) stop()
}

function stop() {
  generation++
  cancelAnimationFrame(frame)
  live.value = false
  scene?.dispose()
  scene = undefined
  if (root.value) root.value.scene = undefined
  host.value?.replaceChildren()
}

function point(event: PointerEvent) {
  if (event.pointerType !== 'mouse' || !scene || !onScreen) return
  const box = root.value!.getBoundingClientRect()
  scene.point({ x: event.clientX - box.left, y: event.clientY - box.top })
}
const leave = () => scene?.point(null)

function press(event: MouseEvent) {
  if (!scene || !moving.value || (event.target as Element).closest('a, button, pre, [role=tab]')) return
  const box = root.value!.getBoundingClientRect()
  scene.poke(event.clientX - box.left, event.clientY - box.top)
}

function scroll() {
  const box = root.value!.getBoundingClientRect()
  scene?.scroll(Math.min(1, Math.max(0, -box.top / box.height)))
}

onMounted(() => {
  measure()
  sizes = new ResizeObserver(measure)
  sizes.observe(root.value!)
  visibility = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting
    run()
  })
  visibility.observe(root.value!)
  document.addEventListener('visibilitychange', run)
  window.addEventListener('pointermove', point, { passive: true })
  document.documentElement.addEventListener('pointerleave', leave)
  window.addEventListener('scroll', scroll, { passive: true })
  hero().addEventListener('click', press)
  // Two frames put us after the first paint.
  requestAnimationFrame(() => requestAnimationFrame(() => (timer = window.setTimeout(start, 30))))
})

watch(reduced, (still) => still && stop())
watch(moving, (on) => {
  if (on) start()
  run()
})

onBeforeUnmount(() => {
  window.clearTimeout(timer)
  hero().removeEventListener('click', press)
  window.removeEventListener('scroll', scroll)
  window.removeEventListener('pointermove', point)
  document.documentElement.removeEventListener('pointerleave', leave)
  document.removeEventListener('visibilitychange', run)
  sizes?.disconnect()
  visibility?.disconnect()
  stop()
})
</script>

<template>
  <div ref="root" class="hero-scene absolute inset-0 overflow-hidden" :style="{ background: css(NIGHT.bottom) }" data-testid="scene" :data-live="live" :data-moving="live && moving">
    <div v-if="layout" class="absolute inset-0" aria-hidden="true">
      <HeroStill :layout="layout" :class="{ 'hero-still-off': live }" class="hero-still" />
      <div ref="host" class="hero-live absolute inset-0" :class="{ 'opacity-0': !live }" />
    </div>
    <button v-if="!reduced" type="button" class="motion-switch" @click.stop="paused = !paused">
      <component :is="paused ? Play : Pause" class="size-3.5" aria-hidden="true" />
      {{ paused ? 'Play motion' : 'Pause motion' }}
    </button>
  </div>
</template>

<style>
.hero-scene {
  --stage-beside: 0;
}

@media (min-width: 64rem) {
  .hero-scene {
    --stage-beside: 1;
  }
}

/* Once per visit to the page: the light comes up, the llama rises to its place. */
.hero-glow {
  animation: light-up var(--duration-intro) var(--ease-rise) both;
}

.hero-still .still-llama {
  animation: rise var(--duration-intro) var(--ease-rise) both;
}

@keyframes light-up {
  from {
    opacity: 0.45;
  }
}

@keyframes rise {
  from {
    transform: translateY(90px);
  }
}

/* The scene fades in over the still, which leaves once it is covered. */
.hero-live {
  transition: opacity 500ms linear;
}

.hero-still-off {
  visibility: hidden;
  transition: visibility 0s 600ms;
}

.motion-switch {
  position: absolute;
  right: max(var(--gutter), (100% - var(--content)) / 2);
  margin-right: -0.5rem;
  bottom: 0.875rem;
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  border-radius: var(--radius-sm);
  padding: 0.375rem 0.5rem;
  font-size: 0.75rem;
  color: var(--muted-foreground);
}

.motion-switch:hover {
  color: var(--foreground);
  background: var(--accent);
}
</style>
