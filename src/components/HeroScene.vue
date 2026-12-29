<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useMotion } from '@/composables/useMotion'
import { hasWebGL } from '@/lib/gpu'
import { FLAT_PACE } from '@/scene/flat'
import { createJudge } from '@/scene/pace'
import type { SceneHandle } from '@/scene/scene'
import { css, layoutStage, NIGHT, type StageLayout } from '@/scene/stage'
import HeroFlat from './HeroFlat.vue'
import MotionSwitch from './MotionSwitch.vue'

// Fills the space its parent gives it. The element with data-stage beside it says
// where the llama stands: beside the text, or in the space below it.
const INTRO_MS = 1500
const FADE_MS = 600
/** Remembers for this visit that the live scene ran badly here. */
const REMEMBER = 'lt-scene'

/** The tests read the scene from its element. */
type Probe = HTMLElement & { scene?: SceneHandle; pace?: { real: boolean; feed(gap: number): void } }

const root = ref<Probe>()
const host = ref<HTMLElement>()
const layout = shallowRef<StageLayout>()
const live = ref(false)
/** Which scene moves: three.js on the graphics card, or the flat one on the processor. */
const drawnBy = ref<'webgl' | 'flat'>('webgl')
const flat = ref<InstanceType<typeof HeroFlat>>()
const { reduced, moving } = useMotion()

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
  judge.pause()
  if (drawnBy.value === 'webgl') scene?.resize(next)
}

let last = 0
let judge = createJudge()

function watchPace(gap: number) {
  const verdict = judge.add(gap)
  if (verdict === 'lower' && !scene!.lower()) judge.exhausted()
  if (verdict === 'full') scene!.full()
  if (verdict === 'slow' && drawnBy.value === 'webgl') goFlat()
}

/** The tests switch the real gaps off and hand in their own. */
const pace = { real: true, feed: watchPace }

function tick(now: number) {
  frame = requestAnimationFrame(tick)
  if (last && drawnBy.value === 'flat' && now - last < FLAT_PACE - 4) return
  const spent = last ? now - last : 16
  if (last && pace.real) watchPace(spent)
  last = now
  scene!.step(Math.min(spent, 50) / 1000)
}

function run() {
  cancelAnimationFrame(frame)
  last = 0
  judge.pause()
  if (scene && moving.value && onScreen && !document.hidden) frame = requestAnimationFrame(tick)
}

function ranBadly() {
  try {
    return sessionStorage.getItem(REMEMBER) === 'flat'
  } catch {
    return false
  }
}

async function start() {
  if (scene || !moving.value) return
  const mine = ++generation
  // Loaded on demand, so three.js never competes with the first paint, and not at all
  // where it could not run or ran badly before.
  const three = !ranBadly() && hasWebGL() ? await import('@/scene/scene').catch(() => undefined) : undefined
  const wait = INTRO_MS - (performance.now() - mountedAt)
  if (wait > 0) await new Promise((resolve) => window.setTimeout(resolve, wait))
  if (mine !== generation || !host.value || !layout.value || !moving.value) return
  if (!three) return startFlat()

  const canvas = document.createElement('canvas')
  canvas.className = 'hero-live block size-full'
  try {
    scene = three.createScene(canvas, layout.value)
  } catch {
    return startFlat()
  }
  drawnBy.value = 'webgl'
  judge = createJudge()
  canvas.addEventListener('webglcontextlost', lost)
  host.value.appendChild(canvas)
  root.value!.scene = scene
  scroll()
  await nextTick()
  live.value = true
  run()
}

/** From the still, or from the moment the live scene has reached. */
function startFlat(at?: number) {
  const handle = flat.value!.handle!
  handle.start(at)
  judge = createJudge()
  drawnBy.value = 'flat'
  root.value!.scene = scene = handle
  live.value = true
  run()
}

/** The live scene fades out over the flat one, which goes on where it was. */
function goFlat(remember = true) {
  try {
    if (remember) sessionStorage.setItem(REMEMBER, 'flat')
  } catch {
    // Then the next page finds out again.
  }
  const old = scene!
  const canvas = host.value?.firstElementChild
  startFlat(old.state().time)
  window.setTimeout(() => {
    old.dispose()
    canvas?.remove()
  }, FADE_MS)
}

// Only for the canvas in use: throwing a scene away loses its context too.
function lost(event: Event) {
  if (event.target === host.value?.firstChild && drawnBy.value === 'webgl') goFlat(false)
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
  root.value!.pace = pace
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
  <div ref="root" class="hero-scene absolute inset-0 overflow-hidden" :style="{ background: css(NIGHT.bottom) }" data-testid="scene" :data-live="live" :data-drawn-by="live ? drawnBy : undefined" :data-moving="live && moving">
    <div v-if="layout" class="absolute inset-0" aria-hidden="true">
      <HeroFlat ref="flat" :layout="layout" :class="{ 'hero-still-off': live && drawnBy === 'webgl' }" class="hero-still" />
      <div ref="host" class="hero-live absolute inset-0" :class="{ 'opacity-0': !live || drawnBy === 'flat' }" />
    </div>
    <MotionSwitch class="hero-switch" />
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

/* Only the keyboard finds it here; everybody else has the one in the footer. */
.hero-switch {
  position: absolute;
  right: max(var(--gutter), (100% - var(--content)) / 2);
  bottom: 0.875rem;
  border-radius: var(--radius-sm);
  padding: 0.375rem 0.75rem;
  font-size: 0.875rem;
  color: var(--accent-foreground);
  background: var(--accent);
}

.hero-switch:not(:focus-visible) {
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  pointer-events: none;
}

/* Once per visit to the page: the light comes up, the llama rises to its place. */
.hero-glow {
  animation: light-up var(--duration-intro) var(--ease-rise) both;
}

.hero-still .still-llama {
  animation: rise var(--duration-intro) var(--ease-rise) both;
}

[data-motion-paused] :is(.hero-glow, .hero-still .still-llama) {
  animation: none;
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
</style>
