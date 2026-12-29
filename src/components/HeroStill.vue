<script setup lang="ts">
import { computed, ref, watchPostEffect } from 'vue'
import { EYE_LEFT, EYE_RIGHT, MOUTH, MUZZLE, OUTLINE } from '@/scene/llama-outline'
import {
  CAMERA_DISTANCE,
  css,
  CUTOUT,
  facing,
  FROST_DEPTH,
  LIGHT_ORCHID,
  lightAt,
  LLAMA_AFTER,
  mix,
  NECK,
  paintSky,
  PLUM,
  RIM,
  shade as tone,
  SHEETS,
  waveHeight,
  type StageLayout,
} from '@/scene/stage'

// The first frame of the scene as a drawing, from the same numbers. It is there
// before the scene has loaded, and instead of it without WebGL or motion.
const props = defineProps<{ layout: StageLayout }>()

const sky = ref<HTMLCanvasElement>()
watchPostEffect(() => sky.value && paintSky(sky.value, props.layout))

type Point = [number, number]
const y = (up: number) => props.layout.height - up
const line = (points: Point[]) => points.map(([px, py]) => `${px.toFixed(1)} ${py.toFixed(1)}`).join('L')
const loop = (text: string) => `M${text.replaceAll(' ', 'L')}Z`

const rows = computed(() => {
  const { layout } = props
  return SHEETS.map((sheet, index) => {
    const front: Point[] = []
    // The upper surface in three strips, brighter towards its far edge.
    const strips: Point[][] = [[], [], []]
    const height = (x: number) => waveHeight(sheet, layout, x, 0)
    for (let x = -64; x <= layout.width + 72; x += 8) {
      const up = height(x)
      // The upper surface shows because the camera looks slightly down on it.
      const depth = sheet.thickness * facing(layout, x, (height(x + 2) - height(x - 2)) / 4)
      front.push([x, y(up)])
      strips.forEach((strip, i) => {
        const shrink = (CAMERA_DISTANCE - sheet.z) / (CAMERA_DISTANCE - sheet.z + (depth * (3 - i)) / 3)
        strip.push([layout.camera.x + (x - layout.camera.x) * shrink, y(layout.camera.y + (up - layout.camera.y) * shrink)])
      })
    }
    const floor = `L${layout.width + 90} ${layout.height + 40}L-90 ${layout.height + 40}Z`
    const shades = Array.from({ length: 17 }, (_, i) => {
      const light = lightAt(layout, (layout.width * i) / 16)
      const body = tone(sheet.dim, sheet.lit, light)
      const own = sheet.glass ? body : mix([0, 0, 0], body, 0.86)
      const edge = (share: number) => css(mix(own, sheet.edge, share * light ** 3))
      return {
        at: `${((100 * i) / 16).toFixed(1)}%`,
        color: css(body),
        // Lies over the glass where the light does not reach.
        dark: css(mix(sheet.dim, [70, 20, 190], 0.35 * light), 1 - Math.min(1, light * 1.05)),
        edge0: edge(0.8),
        edge1: edge(0.4),
        edge2: edge(0.1),
        rim: css(RIM, (sheet.thickness ? 0.25 : 0.5) * light * light),
      }
    })
    const top = y(height(layout.llama.x))
    return { sheet, index, top, crest: `M${line(front)}`, front: `M${line(front)}${floor}`, strips: strips.map((strip) => `M${line(strip)}${floor}`), shades }
  })
})
const kinds = ['color', 'dark', 'edge0', 'edge1', 'edge2', 'rim'] as const
const behind = computed(() => rows.value.slice(0, LLAMA_AFTER))
const before = computed(() => rows.value.slice(LLAMA_AFTER))
const frost = computed(() => FROST_DEPTH * props.layout.scale)
const place = computed(() => {
  const { x, base, scale } = props.layout.llama
  return `translate(${x - CUTOUT.middle * scale} ${y(base + CUTOUT.height * scale)}) scale(${scale})`
})
const face = loop(EYE_LEFT) + loop(EYE_RIGHT) + loop(MUZZLE) + loop(MOUTH)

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
    <svg class="absolute inset-0 size-full" :viewBox="`0 0 ${layout.width} ${layout.height}`" preserveAspectRatio="xMidYMax slice">
      <defs>
        <filter id="still-soft" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur :stdDeviation="13 * layout.scale" />
        </filter>
        <filter id="still-near" filterUnits="userSpaceOnUse" x="-60" y="0" :width="layout.width + 120" :height="layout.height"><feGaussianBlur stdDeviation="9" /></filter>
        <filter id="still-far" filterUnits="userSpaceOnUse" x="-60" y="0" :width="layout.width + 120" :height="layout.height"><feGaussianBlur stdDeviation="37" /></filter>
        <clipPath id="still-face"><path :d="face" clip-rule="evenodd" /></clipPath>
        <clipPath id="still-face-up"><path :d="face" clip-rule="evenodd" transform="translate(0 -3.6)" /></clipPath>
        <template v-for="row in rows" :key="row.index">
          <linearGradient v-for="kind in kinds" :id="`still-${kind}-${row.index}`" :key="kind" gradientUnits="userSpaceOnUse" x1="0" :x2="layout.width" y1="0" y2="0">
            <stop v-for="shade in row.shades" :key="shade.at" :offset="shade.at" :stop-color="shade[kind]" />
          </linearGradient>
          <template v-if="row.sheet.glass">
            <clipPath :id="`still-pane-${row.index}`"><path :d="row.front" /></clipPath>
            <linearGradient :id="`still-clear-${row.index}`" gradientUnits="userSpaceOnUse" x1="0" x2="0" :y1="row.top" :y2="row.top + frost * 1.1">
              <stop offset="0" :stop-color="css(row.sheet.lit)" />
              <stop offset="1" :stop-color="css(row.sheet.glass.low)" />
            </linearGradient>
            <!-- Fairly clear under the crest, dissolved further down. -->
            <linearGradient :id="`still-sink-${row.index}`" gradientUnits="userSpaceOnUse" x1="0" x2="0" :y1="row.top" :y2="row.top + frost * 0.75">
              <stop offset="0" stop-color="#fff" />
              <stop offset="1" stop-color="#000" />
            </linearGradient>
            <mask :id="`still-upper-${row.index}`" maskUnits="userSpaceOnUse" x="-60" y="0" :width="layout.width + 120" :height="layout.height">
              <rect x="-60" :width="layout.width + 120" :height="layout.height" :fill="`url(#still-sink-${row.index})`" />
            </mask>
          </template>
        </template>
      </defs>

      <template v-for="row in behind" :key="row.index">
        <path v-if="row.index" :d="row.front" fill="#150a26" opacity="0.3" filter="url(#still-soft)" />
        <path :d="row.front" :fill="`url(#still-color-${row.index})`" />
        <path :d="row.crest" fill="none" :stroke="`url(#still-rim-${row.index})`" stroke-width="1.2" />
      </template>

      <g class="still-llama">
        <g :transform="place">
          <path :d="loop(OUTLINE)" :fill="css(PLUM)" />
          <path v-for="(piece, i) in edges" :key="i" :d="piece.path" fill="none" :stroke="piece.color" :opacity="piece.opacity" stroke-width="2.6" />
          <!-- Let into the glass: shaded under the upper edge, a little light below. -->
          <path :d="face" fill-rule="evenodd" fill="#5e365b" />
          <g clip-path="url(#still-face)">
            <path :d="face" fill-rule="evenodd" fill="#f6b4f1" transform="translate(0 2)" />
            <path :d="face" fill-rule="evenodd" :fill="css(LIGHT_ORCHID)" transform="translate(0 2)" clip-path="url(#still-face-up)" />
          </g>
        </g>
      </g>

      <template v-for="row in before" :key="row.index">
        <path :d="row.front" fill="#150a26" opacity="0.3" filter="url(#still-soft)" />
        <template v-if="row.sheet.thickness">
          <path v-for="(strip, i) in row.strips" :key="i" :d="strip" :fill="`url(#still-edge${i}-${row.index})`" />
        </template>
        <g v-if="row.sheet.glass" :clip-path="`url(#still-pane-${row.index})`">
          <rect width="100%" height="100%" :fill="`url(#still-clear-${row.index})`" />
          <g :opacity="row.sheet.glass.neck">
            <g filter="url(#still-far)"><path :d="loop(OUTLINE)" :transform="place" :fill="css(NECK[3])" /></g>
            <g v-if="row.sheet.glass.neck === 1" :mask="`url(#still-upper-${row.index})`">
              <g filter="url(#still-near)"><path :d="loop(OUTLINE)" :transform="place" :fill="css(NECK[1])" /></g>
            </g>
          </g>
          <rect width="100%" height="100%" :fill="`url(#still-dark-${row.index})`" />
        </g>
        <path v-else :d="row.front" :fill="`url(#still-color-${row.index})`" />
        <path :d="row.crest" fill="none" :stroke="`url(#still-rim-${row.index})`" stroke-width="1.2" />
      </template>
    </svg>
  </div>
</template>
