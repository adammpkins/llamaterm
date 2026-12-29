// The stage behind the hero, as plain numbers: a dusk sky, seven sheets of waves
// and where the llama stands. The live scene, the still picture and the footer
// all draw from this file, so they always show the same thing.
//
// Everything is in CSS pixels as seen from the resting camera, y up from the
// bottom edge. Depth (z) only shows when the camera moves.

export type Rgb = [number, number, number]

export interface Sheet {
  z: number
  /** Height of the middle of the wave, as a fraction of the stage. */
  crest: number
  amplitude: number
  /** Pixels until the shape repeats. */
  period: number
  /** Pixels per second. The sign alternates from row to row and never changes. */
  speed: number
  phase: [number, number]
  bob: { height: number; seconds: number; phase: number }
  /** Colour where the dusk light falls, and away from it. */
  lit: Rgb
  dim: Rgb
  /** Frosted glass: `lit` is its colour under the crest, `low` further down. */
  glass?: { low: Rgb; /** How much of the neck behind still shows. */ neck: number }
  /** Depth of the upper surface where it turns to the light; none on far rows. */
  thickness: number
  /** What the light adds to that surface, at its far edge. */
  edge: Rgb
}

const hex = (value: string): Rgb => {
  const n = parseInt(value.slice(1), 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}

/** The page below the hero has this colour too: --background in tokens.css. */
export const GROUND = hex('#1a1226')
export const PLUM = hex('#2e1136')
export const LIGHT_ORCHID = hex('#ed87e4')
export const RIM = hex('#ffdcf6')
/** The neck behind frosted glass, from the crest down: measured from the logo. */
export const NECK = ['#905db2', '#7d50a9', '#8251ab', '#9156b3', '#9b5aba'].map(hex)
/** Pixels below the crest, at scale 1, over which the neck dissolves. */
export const FROST_DEPTH = 145

/** Back to front. The llama stands between the third and the fourth. The far rows
 * are almost the horizon; each one nearer is darker, down to the ground. */
export const SHEETS: Sheet[] = [
  { z: -660, crest: 0.402, amplitude: 17, period: 2600, speed: 22, phase: [0.4, 2.2], bob: { height: 2, seconds: 13, phase: 0 }, lit: hex('#f878b8'), dim: hex('#352a6c'), thickness: 0, edge: hex('#f878b8') },
  { z: -430, crest: 0.338, amplitude: 23, period: 1980, speed: -25, phase: [2.9, 0.6], bob: { height: 2.5, seconds: 11, phase: 2 }, lit: hex('#dd5fbd'), dim: hex('#2d2560'), thickness: 0, edge: hex('#dd5fbd') },
  { z: -210, crest: 0.296, amplitude: 19, period: 1440, speed: 24, phase: [4.6, 1.4], bob: { height: 3, seconds: 9.5, phase: 4 }, lit: hex('#a945b9'), dim: hex('#271f54'), thickness: 0, edge: hex('#a945b9') },
  { z: 90, crest: 0.256, amplitude: 40, period: 2240, speed: -26, phase: [3.1, 3.4], bob: { height: 3.5, seconds: 8.7, phase: 1 }, lit: hex('#dc86dc'), dim: hex('#33296f'), glass: { low: hex('#bb68d2'), neck: 1 }, thickness: 25, edge: hex('#f3b4ea') },
  { z: 190, crest: 0.1, amplitude: 17, period: 1180, speed: 28, phase: [0.9, 4.4], bob: { height: 3, seconds: 8, phase: 3 }, lit: hex('#9a50cc'), dim: hex('#281f58'), glass: { low: hex('#6f35ac'), neck: 0.3 }, thickness: 20, edge: hex('#c98be6') },
  { z: 290, crest: 0.062, amplitude: 21, period: 1640, speed: -30, phase: [5.2, 0.2], bob: { height: 3, seconds: 7.3, phase: 5 }, lit: hex('#4d1c66'), dim: hex('#211840'), thickness: 30, edge: hex('#7a2f6c') },
  { z: 390, crest: 0.018, amplitude: 9, period: 2500, speed: 34, phase: [2.2, 5.1], bob: { height: 2, seconds: 6.8, phase: 2.4 }, lit: GROUND, dim: GROUND, thickness: 26, edge: GROUND },
]

export const CALM = 0.4
export const LLAMA_AFTER = 3
export const CAMERA_DISTANCE = 1600
/** The cut-out is 513 x 874; its lower edge is where the logo's pane begins. */
export const CUTOUT = { width: 513, height: 874, middle: 256.5 }

export interface StageLayout {
  width: number
  height: number
  /** Height the waves and the llama are measured by. */
  stage: number
  /** Shrinks waves on narrow screens. */
  scale: number
  llama: { x: number; base: number; scale: number }
  camera: { x: number; y: number }
  /** Left of the first x the waves are calm, right of the second in full swing. */
  calm: [number, number]
  /** Where the dusk is brightest, and how far it lights the waves. */
  glow: { x: number; spread: number }
  /** Horizon and upper end of the dusk's colours; how far the light reaches each way. */
  sky: { horizon: number; top: number; left: number; right: number; up: number }
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

/**
 * stage: the part of the height that belongs to the scene. It is the whole hero
 * when the text stands beside the llama, and the space below it on phones.
 */
export function layoutStage(width: number, height: number, stage: number, llamaX: number): StageLayout {
  const beside = stage >= height
  const base = stage * 0.24
  const tall = Math.min(stage * 0.615, beside ? width * 0.42 : width * 0.95)
  const llama = { x: llamaX, base, scale: tall / CUTOUT.height }
  return {
    width,
    height,
    stage,
    scale: clamp(width / 1440, 0.5, 1.2) * 0.35 + clamp(stage / 900, 0.5, 1.2) * 0.65,
    llama,
    camera: { x: llamaX, y: base + tall * 0.55 },
    calm: beside ? [width * 0.3, width * 0.56] : [-2, -1],
    glow: { x: beside ? llamaX + stage * 0.13 : llamaX, spread: stage * (beside ? 0.68 : 0.75) },
    sky: {
      horizon: stage * 0.4,
      top: base + tall * 1.07,
      left: beside ? Math.min(stage * 0.5, width * 0.32) : Math.max(width * 0.62, stage * 0.5),
      right: beside ? stage * 0.62 : Math.max(width * 0.62, stage * 0.5),
      up: stage * (beside ? 0.56 : 0.5),
    },
  }
}

export const profile = (angle: number, [a, b]: [number, number]) =>
  0.58 * Math.cos(2 * angle + a) + 0.34 * Math.cos(3 * angle + b) + 0.13 * Math.cos(5 * angle - a)

/** How far a sheet has travelled, folded into one period so it never grows. */
export function travel(sheet: Sheet, layout: Pick<StageLayout, 'scale'>, seconds: number) {
  const period = sheet.period * layout.scale
  return ((sheet.speed * seconds) % period + period) % period
}

export const bob = (sheet: Sheet, layout: Pick<StageLayout, 'scale'>, seconds: number) =>
  sheet.bob.height * layout.scale * Math.sin((2 * Math.PI * seconds) / sheet.bob.seconds + sheet.bob.phase)

/** Part of its swing a wave keeps at x: little of it beside the text. */
export function swing({ calm: [from, to] }: StageLayout, x: number) {
  const t = clamp((x - from) / (to - from), 0, 1)
  return CALM + (1 - CALM) * t * t * (3 - 2 * t)
}

/** Height of a wave above the bottom edge at x. */
export function waveHeight(sheet: Sheet, layout: StageLayout, x: number, seconds: number) {
  const angle = (2 * Math.PI * (x - layout.llama.x - travel(sheet, layout, seconds))) / (sheet.period * layout.scale)
  return (
    sheet.crest * layout.stage + bob(sheet, layout, seconds) + sheet.amplitude * layout.scale * swing(layout, x) * profile(angle, sheet.phase)
  )
}

/** The swell a click sends out from the llama, at scale 1: low, long and soft. */
const RIPPLE = { height: 11, width: 220, speed: 330, rise: 0.7, seconds: 4 }
export interface Ripple { x: number; radius: number; height: number; width: number }

/** The swell at an age in seconds; undefined once it has died away. */
export function ripple(x: number, age: number, scale: number): Ripple | undefined {
  if (age >= RIPPLE.seconds) return
  const height = RIPPLE.height * smooth(0, RIPPLE.rise, age) * (1 - age / RIPPLE.seconds) ** 2
  return { x, radius: age * RIPPLE.speed * scale, height: height * scale, width: RIPPLE.width * scale }
}

/** What swells add to a sheet at depth z; must match lift() in shaders.ts. */
export function rippleLift(ripples: Ripple[], x: number, z: number) {
  const packet = (d: number) => Math.exp(-d * d) * Math.cos(1.6 * d)
  const rise = ripples.reduce((sum, r) => sum + r.height * (packet((x - r.x - r.radius) / r.width) + packet((x - r.x + r.radius) / r.width)), 0)
  return rise * (0.55 + (z + 660) / 1100)
}

/** 1 in the dusk light, falling to 0 away from it. */
export const lightAt = (layout: StageLayout, x: number) => Math.exp(-(((x - layout.glow.x) / layout.glow.spread) ** 2))

// The logo's sky, measured from its horizon up: colour depends on height alone.
export const DUSK = [
  '#fe7ebd', '#fc7dc4', '#f67acc', '#ef78d3', '#e677da', '#de77e0', '#d476e6', '#cb76ec',
  '#c175f1', '#b974f5', '#b173f9', '#aa73fa', '#a373fc', '#9d72fc', '#9773fc', '#9373fc',
].map(hex)
/** The light fades through this violet, never through grey, into the night. */
export const DEEP = hex('#3a2478')
export const NIGHT = { top: hex('#110c20'), bottom: hex('#1c1334') }

export const smooth = (low: number, high: number, value: number) => {
  const t = clamp((value - low) / (high - low), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Colour of the sky; must match skyAt() in shaders.ts. */
export function skyAt({ sky, glow, height }: StageLayout, x: number, y: number): Rgb {
  const at = clamp((y - sky.horizon) / (sky.top - sky.horizon), 0, 1) * (DUSK.length - 1)
  const low = Math.min(DUSK.length - 2, Math.floor(at))
  const dusk = mix(DUSK[low], DUSK[low + 1], at - low)
  const side = Math.abs(x - glow.x) / (x < glow.x ? sky.left : sky.right)
  const light = Math.exp(-(side ** 2.2) - (Math.max(0, y - sky.horizon) / sky.up) ** 3)
  const night = mix(NIGHT.bottom, NIGHT.top, y / height)
  return mix(mix(night, DEEP, smooth(0, 0.5, light)), dusk, smooth(0.1, 0.92, light))
}

/** The still's sky: worked out small and scaled up once, so that showing it is a plain copy. */
export function paintSky(canvas: HTMLCanvasElement, layout: StageLayout) {
  const small = document.createElement('canvas')
  const width = (small.width = Math.ceil(layout.width / 6))
  const height = (small.height = Math.ceil(layout.height / 6))
  const context = small.getContext('2d')
  const large = canvas.getContext('2d')
  if (!context || !large) return
  const image = context.createImageData(width, height)
  for (let row = 0, i = 0; row < height; row++) {
    for (let column = 0; column < width; column++, i += 4) {
      const color = skyAt(layout, ((column + 0.5) / width) * layout.width, (1 - (row + 0.5) / height) * layout.height)
      // A little noise hides the steps between neighbouring colours.
      const noise = Math.random() - 0.5
      for (let k = 0; k < 3; k++) image.data[i + k] = color[k] + noise
      image.data[i + 3] = 255
    }
  }
  context.putImageData(image, 0, 0)
  canvas.width = Math.round(layout.width * Math.min(2, window.devicePixelRatio))
  canvas.height = Math.round(layout.height * Math.min(2, window.devicePixelRatio))
  large.imageSmoothingQuality = 'high'
  large.drawImage(small, 0, 0, canvas.width, canvas.height)
}

/** What shade() adds halfway. */
export const VIOLET: Rgb = [13, -51, 66]
/** Between night and light a colour stays violet instead of turning grey. */
export const shade = (dim: Rgb, lit: Rgb, light: number) =>
  mix(dim, lit, light).map((value, i) => clamp(value + light * (1 - light) * VIOLET[i], 0, 255)) as Rgb

/** How far a wave's upper edge turns to the light, 0..1; must match facing() in shaders.ts. */
export function facing(layout: StageLayout, x: number, slope: number) {
  return smooth(-0.07, 0.13, -slope * Math.tanh((layout.glow.x - x) / (260 * layout.scale)) + 0.02)
}

export const css = ([r, g, b]: Rgb, alpha = 1) => `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)} / ${alpha})`
export const mix = (a: Rgb, b: Rgb, t: number) => a.map((value, i) => value + (b[i] - value) * t) as Rgb
