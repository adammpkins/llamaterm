<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useReducedMotion } from '@/composables/useReducedMotion'
import type { SceneHandle } from '@/scene/scene'

// Drift this slow looks the same at 30 frames a second and costs half as much.
const FRAME_MS = 1000 / 30

const root = ref<HTMLElement>()
const host = ref<HTMLElement>()
const live = ref(false)
const reducedMotion = useReducedMotion()

let stop: (() => void) | undefined
let generation = 0

async function start() {
  const mine = ++generation
  if (reducedMotion.value || !window.WebGL2RenderingContext) return
  // Loaded on demand so three.js never competes with the first paint.
  const { createScene } = await import('@/scene/scene')
  if (mine !== generation || !host.value || !root.value) return

  // A fresh canvas per start: a disposed context cannot be reused.
  const canvas = document.createElement('canvas')
  canvas.className = 'block size-full'
  let scene: SceneHandle
  try {
    scene = createScene(canvas)
  } catch {
    return
  }
  host.value.appendChild(canvas)

  let frame = 0
  let last = 0
  let onScreen = true
  const target = { x: 0, y: 0 }
  const pointer = { x: 0, y: 0 }

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick)
    if (now - last < FRAME_MS) return
    last = now
    pointer.x += (target.x - pointer.x) * 0.05
    pointer.y += (target.y - pointer.y) * 0.05
    scene.render(now / 1000, pointer.x, pointer.y)
  }
  const run = () => {
    cancelAnimationFrame(frame)
    if (onScreen && !document.hidden) frame = requestAnimationFrame(tick)
  }
  const resize = () => {
    scene.resize(canvas.clientWidth, canvas.clientHeight)
    scene.render(performance.now() / 1000, pointer.x, pointer.y)
  }
  const move = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    target.x = (event.clientX / window.innerWidth) * 2 - 1
    target.y = (event.clientY / window.innerHeight) * 2 - 1
  }
  const lost = (event: Event) => {
    event.preventDefault()
    teardown()
  }

  const sizes = new ResizeObserver(resize)
  const visibility = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting
    run()
  })

  const teardown = () => {
    cancelAnimationFrame(frame)
    sizes.disconnect()
    visibility.disconnect()
    document.removeEventListener('visibilitychange', run)
    window.removeEventListener('pointermove', move)
    canvas.removeEventListener('webglcontextlost', lost)
    scene.dispose()
    canvas.remove()
    live.value = false
    stop = undefined
  }

  resize()
  sizes.observe(canvas)
  visibility.observe(root.value)
  document.addEventListener('visibilitychange', run)
  window.addEventListener('pointermove', move, { passive: true })
  canvas.addEventListener('webglcontextlost', lost)
  live.value = true
  stop = teardown
  run()
}

function halt() {
  generation++
  stop?.()
}

let idle: number | undefined

onMounted(() => {
  // Two frames put us after the first paint.
  requestAnimationFrame(() => requestAnimationFrame(() => (idle = window.setTimeout(start, 50))))
})

watch(reducedMotion, () => {
  halt()
  start()
})

onBeforeUnmount(() => {
  window.clearTimeout(idle)
  halt()
})
</script>

<template>
  <div
    ref="root"
    class="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    style="background: var(--page-background)"
    aria-hidden="true"
    data-testid="scene"
    :data-live="live"
  >
    <svg class="scene-fallback absolute inset-x-0 bottom-0 h-[42%] w-full" viewBox="0 0 100 42" preserveAspectRatio="none" :class="{ 'opacity-0': live }">
      <path fill="var(--scene-ridge-1)" d="M0 13 C18 7 30 17 48 14 S82 6 100 12 V42 H0Z" />
      <path fill="var(--scene-ridge-2)" d="M0 17 C15 22 34 9 55 17 S86 22 100 15 V42 H0Z" />
      <path fill="var(--scene-ridge-3)" d="M0 28 C22 18 38 31 60 27 S88 20 100 27 V42 H0Z" />
      <path fill="var(--scene-ridge-4)" d="M0 34 C20 39 42 30 64 36 S90 38 100 33 V42 H0Z" />
    </svg>
    <div ref="host" class="absolute inset-0" />
  </div>
</template>

<style scoped>
.scene-fallback {
  transition: opacity var(--duration-reveal) var(--ease-standard);
}
</style>
