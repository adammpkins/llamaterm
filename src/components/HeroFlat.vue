<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { createFlat, type FlatHandle } from '@/scene/flat'
import { EYE_LEFT, EYE_RIGHT, MOUTH, MUZZLE, OUTLINE } from '@/scene/llama-outline'
import { css, CUTOUT, LIGHT_ORCHID, PLUM, type StageLayout } from '@/scene/stage'

// The hero drawn without a graphics card: water in front of and behind a llama that is
// a drawing. Standing still it is the first picture everybody sees, and the only one
// with reduced motion; scene/flat.ts moves it where there is no card to draw the
// live scene.
const props = defineProps<{ layout: StageLayout }>()

const sky = ref<HTMLCanvasElement>()
const back = ref<HTMLCanvasElement>()
const front = ref<HTMLCanvasElement>()
const llama = ref<HTMLElement>()
const lids = ref<SVGGElement>()
const handle = shallowRef<FlatHandle>()
defineExpose({ handle })

onMounted(() => {
  handle.value = createFlat({ sky: sky.value!, back: back.value!, front: front.value!, llama: llama.value!, lids: lids.value! }, props.layout)
  watch(() => props.layout, (layout) => handle.value!.resize(layout))
})
onBeforeUnmount(() => handle.value?.dispose())

type Point = [number, number]
const loop = (text: string) => `M${text.replaceAll(' ', 'L')}Z`
const eyes = loop(EYE_LEFT) + loop(EYE_RIGHT)
const face = eyes + loop(MUZZLE) + loop(MOUTH)
/** The drawing ends well below the crest of the glass before it. */
const TALL = 1180

// The light on the polished edge, by the direction each piece of it faces.
const edges = (() => {
  const points = OUTLINE.split(' ').map((pair) => pair.split(',').map(Number) as Point)
  const area = points.reduce((sum, [ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length]
    return sum + ax * by - bx * ay
  }, 0)
  const out = Math.sign(area)
  const found = new Map<string, { color: string; opacity: number; path: string }>()
  points.forEach(([ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length]
    const length = Math.hypot(bx - ax, by - ay) || 1
    const [nx, ny] = [(out * (by - ay)) / length, (out * (ax - bx)) / length]
    const sun = Math.max(0, 0.9 * nx + 0.44 * ny) ** 2.6
    const cool = 0.55 * Math.max(0, -0.1 * nx - 0.995 * ny) ** 3
    const color = sun > cool ? '#ff8a9e' : '#a08cff'
    const opacity = Math.round(Math.max(sun, cool) * 8) / 10
    if (!opacity) return
    const key = color + opacity
    const piece = found.get(key) ?? { color, opacity, path: '' }
    piece.path += `M${(ax - nx * 1.2).toFixed(1)} ${(ay - ny * 1.2).toFixed(1)}L${(bx - nx * 1.2).toFixed(1)} ${(by - ny * 1.2).toFixed(1)}`
    found.set(key, piece)
  })
  return [...found.values()]
})()
</script>

<template>
  <div class="absolute inset-0">
    <canvas ref="sky" class="hero-glow absolute inset-0 size-full" />
    <canvas ref="back" class="water" />
    <div class="still-llama" :style="{ left: `${layout.llama.x - CUTOUT.middle * layout.llama.scale}px`, bottom: `${layout.llama.base}px`, width: `${CUTOUT.width * layout.llama.scale}px`, height: `${CUTOUT.height * layout.llama.scale}px` }">
      <div ref="llama" class="float">
        <svg :viewBox="`-4 0 ${CUTOUT.width + 8} ${TALL}`" :width="(CUTOUT.width + 8) * layout.llama.scale" :height="TALL * layout.llama.scale" :style="{ marginLeft: `${-4 * layout.llama.scale}px` }">
          <defs>
            <clipPath id="still-face"><path :d="face" clip-rule="evenodd" /></clipPath>
            <clipPath id="still-face-up"><path :d="face" clip-rule="evenodd" transform="translate(0 -3.6)" /></clipPath>
            <clipPath id="still-body"><path :d="loop(OUTLINE)" /></clipPath>
            <filter id="still-glow" filterUnits="userSpaceOnUse" x="-30" y="-30" width="573" height="940"><feGaussianBlur stdDeviation="11" /></filter>
          </defs>
          <path :d="loop(OUTLINE)" :fill="css(PLUM)" />
          <!-- Light enters from the lit side and fades; the polished edge is brightest. -->
          <g clip-path="url(#still-body)" fill="none">
            <g filter="url(#still-glow)" opacity="0.5"><path v-for="(piece, i) in edges" :key="i" :d="piece.path" :stroke="piece.color" :opacity="piece.opacity" stroke-width="22" /></g>
            <path v-for="(piece, i) in edges" :key="i" :d="piece.path" :stroke="piece.color" :opacity="Math.min(1, piece.opacity * 1.2)" stroke-width="6" />
          </g>
          <!-- Let into the glass: shaded under the upper edge, a little light below. -->
          <path :d="face" fill-rule="evenodd" fill="#5e365b" />
          <g clip-path="url(#still-face)">
            <path :d="face" fill-rule="evenodd" fill="#f6b4f1" transform="translate(0 2)" />
            <path :d="face" fill-rule="evenodd" :fill="css(LIGHT_ORCHID)" transform="translate(0 2)" clip-path="url(#still-face-up)" />
          </g>
        </svg>
        <!-- The straight, heavy lids; they leave a sliver. -->
        <svg class="eyes" viewBox="80 380 350 70" :width="350 * layout.llama.scale" :height="70 * layout.llama.scale" :style="{ left: `${80 * layout.llama.scale}px`, top: `${380 * layout.llama.scale}px` }">
          <!-- A little wider than the eyes, or their soft rim would show. -->
          <mask id="still-eyes" maskUnits="userSpaceOnUse" x="80" y="380" width="350" height="70"><path :d="eyes" fill="#fff" stroke="#fff" stroke-width="3" /></mask>
          <g mask="url(#still-eyes)">
            <g ref="lids" visibility="hidden">
              <path d="M90 388H215V438H90ZM294 388H422V438H294Z" fill="#8a4e85" />
              <path d="M90 388H215V435H90ZM294 388H422V435H294Z" :fill="css(PLUM)" />
            </g>
          </g>
        </svg>
      </div>
    </div>
    <canvas ref="front" class="water" />
  </div>
</template>

<style scoped>
/* Layers of their own: moving one never means painting another again. */
.water {
  position: absolute;
  left: 0;
  width: 100%;
  will-change: transform;
}

.still-llama {
  position: absolute;
}

.float {
  will-change: transform;
}

svg {
  display: block;
  max-width: none;
}

.eyes {
  position: absolute;
  will-change: transform;
}
</style>
