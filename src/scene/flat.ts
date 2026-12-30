// The hero without a graphics card: the same stage, drawn on the processor. It is also
// the first picture everybody sees, before the live scene has loaded.
//
// Each pixel is written once: every column is walked from the farthest crest down to
// the ground. Colours follow SHEET_FRAGMENT in shaders.ts, seen from the resting
// camera; whatever does not move is worked out once, in tables. The llama is a drawing
// of its own (HeroFlat.vue) that only rises and sinks between two pictures of water.
import { OUTLINE } from './llama-outline'
import type { SceneHandle, SceneState } from './scene'
import {
  bob,
  CAMERA_DISTANCE,
  CUTOUT,
  facing,
  FROST_DEPTH,
  lightAt,
  LLAMA_AFTER,
  NECK,
  paintSky,
  profile,
  type Rgb,
  RIM,
  ripple,
  rippleLift,
  shade,
  SHEETS,
  smooth,
  swing,
  travel,
  type StageLayout,
  VIOLET,
} from './stage'

export interface FlatParts {
  sky: HTMLCanvasElement
  /** The rows behind the llama, and those before it. */
  back: HTMLCanvasElement
  front: HTMLCanvasElement
  llama: HTMLElement
  lids: SVGGElement
}

export interface FlatHandle extends SceneHandle {
  /** Take over from the live scene at its moment, or get ready to move. */
  start(at?: number): void
}

/** Milliseconds between two frames. Faster screens would only cost more. */
export const FLAT_PACE = 1000 / 60
/** How many pixels of water may be drawn for a frame, in steps of quality. */
const BUDGET = [1_500_000, 850_000, 450_000]
/** Pixels per CSS pixel while it moves. At 1 on a usual screen, showing it is a plain copy. */
const RATIOS = [2, 1.5, 1, 0.75, 0.5]
const EASE_IN_SECONDS = 1.4
const PROFILE_STEPS = 4096
/** Shadows are gone after this many of their reaches. */
const REACHES = 4

const between = (low: number, high: number) => low + Math.random() * (high - low)
const unit = (value: number) => (value < 0 ? 0 : value > 1 ? 1 : value)
/** Share of a sheet's shadow that is left at a distance; shadeFrom() in shaders.ts. */
const shadeAt = (away: number, reach: number) => Math.exp(-away / reach) * 0.62 + Math.exp(-away / (reach * 0.28)) * 0.38
const SHADOW_TINT = [0.85, 1, 0.72]
const PLUM_SHADE = 7 | (15 << 16)

// A little noise hides the steps between neighbouring colours.
const NOISE = Float32Array.from({ length: 4096 }, () => Math.random())

/** Blurs in place: three rounds of a running mean are close to a gaussian. */
function blur(values: Float32Array, width: number, height: number, sigma: number) {
  const radius = Math.max(1, Math.round(sigma - 0.5))
  const line = new Float32Array(Math.max(width, height))
  const run = (start: number, step: number, count: number) => {
    for (let round = 0; round < 3; round++) {
      let sum = 0
      for (let i = 0; i < count; i++) line[i] = values[start + i * step]
      for (let i = -radius; i < count; i++) {
        if (i + radius < count) sum += line[i + radius]
        if (i - radius - 1 >= 0) sum -= line[i - radius - 1]
        if (i >= 0) values[start + i * step] = sum / (2 * radius + 1)
      }
    }
  }
  for (let y = 0; y < height; y++) run(y * width, 1, width)
  for (let x = 0; x < width; x++) run(x, width, height)
}

/** One of the two pictures of water. */
interface Pane {
  context: CanvasRenderingContext2D
  image: ImageData
  pixels: Uint32Array
  /** Height above the bottom edge of the picture's upper edge. */
  top: number
  height: number
}

/** What stays the same for a sheet while the layout does. */
interface Look {
  /** Per column: the wave's swing, and its colour as `base` plus `gain` times the depth's colour. */
  swing: Float32Array
  base: Float32Array[]
  gain: Float32Array
  glow: Float32Array
  /** The upper surface at its far edge, and how much of that colour the light brings out. */
  far: Float32Array
  rim: Float32Array
  /** Per pixel below the crest. */
  deep: Float32Array[]
  shine: Float32Array
  /** Per pixel above the next crest: what its shadow leaves. */
  left: Float32Array[]
}

interface Neck { from: number; to: number; pad: number; width: number; height: number; sharp: Float32Array; near: Float32Array; far: Float32Array }

const PROFILES = SHEETS.map((sheet) => Float32Array.from({ length: PROFILE_STEPS + 1 }, (_, i) => profile((2 * Math.PI * i) / PROFILE_STEPS, sheet.phase)))

export function createFlat(parts: FlatParts, first: StageLayout): FlatHandle {
  const outline = new Path2D(`M${OUTLINE.replaceAll(' ', 'L')}Z`)
  let layout = first
  let running = false
  let quality = 0
  let time = 0
  let life = 0
  let ratio = 1
  let width = 0
  let panes: Pane[] = []
  let looks: Look[] = []
  let neck: Neck
  let towards = new Float32Array()
  let crests: Float32Array[] = []
  let tops: Float32Array[] = []
  let turned: Float32Array[] = []
  /** The llama's own shadow on the row behind it, per column. */
  let beside = new Float32Array()

  let nextBlink = between(4, 8)
  let blinkAge = Infinity
  let blink = 0
  const rings: { x: number; age: number }[] = []

  function prepare() {
    const { scale, stage, llama } = layout
    const reachOf = (i: number) => SHEETS[i].crest * stage + (SHEETS[i].amplitude * 1.05 + SHEETS[i].bob.height + 30) * scale
    const backTop = Math.ceil(Math.max(...SHEETS.slice(0, LLAMA_AFTER).map((_, i) => reachOf(i)))) + 2
    const pane = SHEETS[LLAMA_AFTER]
    const backLow = Math.max(0, Math.floor(pane.crest * stage - (pane.amplitude * 1.05 + pane.bob.height + 30) * scale))
    const frontTop = Math.ceil(reachOf(LLAMA_AFTER) + 60 * scale)
    const spans = [[parts.back, backTop, backLow], [parts.front, frontTop, 0]] as const

    const area = spans.reduce((sum, [, high, low]) => sum + layout.width * (high - low), 0)
    // A still may take its time; a moving picture may not.
    ratio = Math.min(2, window.devicePixelRatio)
    if (running) ratio = RATIOS.find((one) => one <= ratio && area * one * one <= BUDGET[quality]) ?? 0.5
    width = Math.max(1, Math.round(layout.width * ratio))
    ratio = width / layout.width
    panes = spans.map(([canvas, top, low]) => {
      const height = Math.round((top - low) * ratio)
      canvas.width = width
      canvas.height = height
      canvas.style.top = `${layout.height - top}px`
      canvas.style.height = `${height / ratio}px`
      const context = canvas.getContext('2d', { willReadFrequently: true })!
      const image = context.createImageData(width, height)
      return { context, image, pixels: new Uint32Array(image.data.buffer), top, height }
    })

    const columns = <T>(read: (x: number) => T) => Array.from({ length: width }, (_, i) => read((i + 0.5) / ratio))
    const light = columns((x) => lightAt(layout, x))
    towards = Float32Array.from(columns((x) => Math.tanh((layout.glow.x - x) / (260 * scale))))
    const swings = Float32Array.from(columns((x) => swing(layout, x)))
    const depths = Math.max(...panes.map((one) => one.height)) + 4
    const behind = light.map((l) => shade(SHEETS[LLAMA_AFTER - 1].dim, SHEETS[LLAMA_AFTER - 1].lit, l))
    looks = SHEETS.map((sheet, index) => {
      const last = index === SHEETS.length - 1
      const dark = last ? 0 : Math.min(0.36, 0.16 + index * 0.08)
      const down = (read: (below: number) => number) => Float32Array.from({ length: depths }, (_, d) => read(d / ratio))
      const { glass } = sheet
      // Glass lets a little of what is behind it through.
      const own = 0.88
      return {
        swing: swings.map((s) => s * sheet.amplitude * scale),
        base: [0, 1, 2].map((c) =>
          Float32Array.from(light, (l, i) => {
            if (!glass) return shade(sheet.dim, sheet.lit, l)[c]
            // shade(), with the glass's own colour still to be added.
            const near = Math.min(1, l * 1.05)
            return sheet.dim[c] * (1 - near) + near * (1 - near) * VIOLET[c] + near * (1 - own) * behind[i][c]
          }),
        ),
        gain: Float32Array.from(light, (l) => Math.min(1, l * 1.05)),
        glow: Float32Array.from(light, (l) => l * 0.05 * 255),
        far: Float32Array.from(light, (l) => (glass ? 0.85 : 0.7) * l ** 3),
        rim: Float32Array.from(light, (l) => l * l),
        deep: glass
          ? [0, 1, 2].map((c) => down((b) => own * (sheet.lit[c] + (glass.low[c] - sheet.lit[c]) * smooth(0, 1.1, b / (FROST_DEPTH * scale)))))
          : [down((b) => (last ? 1 : 1 - 0.12 * smooth(0, 170 * scale, b)))],
        shine: down((b) => Math.exp(-b / (30 * scale))),
        left: SHADOW_TINT.map((tint) =>
          Float32Array.from({ length: Math.ceil(26 * scale * REACHES * ratio) + 2 }, (_, d) => 1 - dark * shadeAt(d / ratio, 26 * scale) * tint),
        ),
      }
    })
    beside = Float32Array.from(columns((x) => {
      const middle = SHEETS[LLAMA_AFTER - 1].crest * stage
      const side = llama.scale * 208 - (middle - llama.base) * 0.155
      return 0.3 * Math.exp(-Math.max(0, Math.abs(x - llama.x) - side) / (24 * scale))
    }))
    const rows = () => SHEETS.map(() => new Float32Array(width))
    ;[crests, tops, turned] = [rows(), rows(), rows()]

    // The neck, sharp for the shadow on it and dissolved for the glass before it.
    const pad = Math.ceil(110 * scale * ratio)
    const half = 215 * llama.scale * ratio
    const from = Math.floor(llama.x * ratio - half) - pad
    const box = { from, to: Math.ceil(llama.x * ratio + half) + pad, pad, width: 0, height: panes[1].height + pad * 2 }
    box.width = box.to - box.from
    const stencil = document.createElement('canvas')
    stencil.width = box.width
    stencil.height = box.height
    const drawing = stencil.getContext('2d', { willReadFrequently: true })!
    drawing.setTransform(ratio * llama.scale, 0, 0, ratio * llama.scale, (llama.x - CUTOUT.middle * llama.scale) * ratio - from, (panes[1].top - llama.base - CUTOUT.height * llama.scale) * ratio + pad)
    drawing.fill(outline)
    const data = drawing.getImageData(0, 0, box.width, box.height).data
    const sharp = Float32Array.from({ length: box.width * box.height }, (_, i) => data[i * 4 + 3] / 255)
    const near = sharp.slice()
    blur(near, box.width, box.height, 9 * ratio)
    const far = near.slice()
    blur(far, box.width, box.height, 37 * scale * ratio)
    neck = { ...box, sharp, near, far }
  }

  function measure() {
    const { scale, stage, llama, camera } = layout
    const alive = rings.map((ring) => ripple(ring.x, ring.age, scale)).filter((one) => !!one)
    SHEETS.forEach((sheet, r) => {
      const [crest, top, turn] = [crests[r], tops[r], turned[r]]
      const { swing: swings } = looks[r]
      const table = PROFILES[r]
      const middle = sheet.crest * stage + bob(sheet, layout, time)
      const period = sheet.period * scale
      const step = PROFILE_STEPS / period / ratio
      let at = ((((0.5 / ratio - llama.x - travel(sheet, layout, time)) / period) % 1) + 1) * PROFILE_STEPS
      for (let i = 0; i < width; i++, at += step) {
        while (at >= PROFILE_STEPS) at -= PROFILE_STEPS
        const low = at | 0
        crest[i] = middle + swings[i] * (table[low] + (table[low + 1] - table[low]) * (at - low))
      }
      if (alive.length) for (let i = 0; i < width; i++) crest[i] += rippleLift(alive, (i + 0.5) / ratio, sheet.z)
      if (!sheet.thickness) return top.set(crest)
      const away = CAMERA_DISTANCE - sheet.z
      for (let i = 0; i < width; i++) {
        const [a, b] = [i ? i - 1 : 0, i + 1 < width ? i + 1 : i]
        const t = unit((0.09 - ((crest[b] - crest[a]) * ratio * towards[i]) / (b - a)) / 0.2)
        turn[i] = t * t * (3 - 2 * t)
        const depth = sheet.thickness * turn[i]
        top[i] = crest[i] + ((camera.y - crest[i]) * depth) / (away + depth)
      }
    })
  }

  /** Rows `from` up to `to` of one picture; where the row `to` begins, the picture ends. */
  function paint({ pixels, top: high, height, context, image }: Pane, from: number, to: number, ride: number) {
    // Everything above the first crest is clear again.
    let clear = 0
    for (let i = 0; i < width; i++) clear = Math.max(clear, (high - tops[from][i]) * ratio)
    pixels.fill(0, 0, Math.min(height, Math.ceil(clear) + 1) * width)

    for (let r = from; r < to; r++) {
      const sheet = SHEETS[r]
      const look = looks[r]
      const { deep, shine, left, far, rim } = look
      const [baseR, baseG, baseB] = look.base
      const [leftR, leftG, leftB] = left
      const [deepR, deepG, deepB] = deep
      const none = leftR.length - 1
      const glass = !!sheet.glass
      const next = r + 1 < SHEETS.length ? r + 1 : -1
      const thick = sheet.thickness > 0
      const under = glass || !thick ? 1 : 0.86
      const [edgeR, edgeG, edgeB] = sheet.edge
      const strength = sheet.glass?.neck ?? 0

      for (let i = 0; i < width; i++) {
        const start = (high - tops[r][i]) * ratio
        const crest = (high - crests[r][i]) * ratio
        const end = next < 0 ? height : Math.min(height, Math.floor((high - tops[next][i]) * ratio) + 1)
        let j = Math.max(0, Math.floor(start))
        if (j >= end) continue
        const shadow = next < 0 ? 1e6 : Math.floor((high - crests[next][i]) * ratio)
        const [r0, g0, b0] = [baseR[i], baseG[i], baseB[i]]
        const gain = look.gain[i]
        const glow = look.glow[i]
        const side = r === LLAMA_AFTER - 1 ? beside[i] : 0
        const inNeck = strength > 0 && i >= neck.from && i < neck.to
        const noise = (i * 1031) & 4095
        // The first pixels hold the edges: the upper surface, the crest, the line of light.
        const solid = Math.min(end, Math.ceil(crest + 1.7 * ratio) + 1)
        const hair = glass ? 0.05 + 0.4 * (1 - turned[r][i]) : thick ? 0.06 + 0.2 * turned[r][i] : 0.5
        const surface = Math.max(0.001, crest - start)
        let p = j * width + i

        // Bends what is behind it a little sideways.
        const bend = inNeck ? Math.round(((crests[r][Math.min(width - 1, i + 1)] - crests[r][Math.max(0, i - 1)]) / 2) * ratio * 46 * layout.scale * ratio) : 0
        const column = inNeck ? Math.min(neck.width - 1, Math.max(0, i - neck.from + bend)) : 0

        const mixed = inNeck || side > 0.01
        for (; j < (mixed ? end : solid); j++, p += width) {
          const d = j > crest ? (j - crest) | 0 : 0
          const a = shadow - j < 0 ? 0 : shadow - j > none ? none : shadow - j
          let red: number, green: number, blue: number
          if (glass) {
            let [cr, cg, cb] = [deepR[d], deepG[d], deepB[d]]
            if (inNeck) {
              const at = (Math.min(neck.height - 1, Math.max(0, j + neck.pad + ride + FROST[r].dip[d])) | 0) * neck.width + column
              const soft = FROST[r].soft[d]
              const k = (neck.near[at] * (1 - soft) + neck.far[at] * soft) * FROST[r].keep[d]
              cr += (FROST[r].tone[0][d] - cr) * k
              cg += (FROST[r].tone[1][d] - cg) * k
              cb += (FROST[r].tone[2][d] - cb) * k
            }
            const s = shine[d] * glow
            red = r0 + cr * gain + s
            green = g0 + cg * gain + s
            blue = b0 + cb * gain + s
          } else {
            const f = deepR[d]
            red = r0 * f
            green = g0 * f
            blue = b0 * f
          }
          if (side > 0.01 && 1 - leftG[a] < side) {
            red *= 1 - side * 0.85
            green *= 1 - side
            blue *= 1 - side * 0.72
          } else {
            red *= leftR[a]
            green *= leftG[a]
            blue *= leftB[a]
          }

          if (j < solid) {
            const below = (j + 0.5 - crest) / ratio
            const body = unit(j + 1 - crest)
            const soft = unit((below - 0.5) / 1.2)
            const line = body * (1 - soft * soft * (3 - 2 * soft)) * rim[i] * hair
            red += (RIM[0] - red) * line
            green += (RIM[1] - green) * line
            blue += (RIM[2] - blue) * line
            if (body < 1 && thick) {
              const v = unit((crest - j - 0.5) / surface)
              const lit = far[i] * (glass ? v * v : v)
              const share = 1 - body
              red += (red * under + (edgeR - red * under) * lit - red) * share
              green += (green * under + (edgeG - green * under) * lit - green) * share
              blue += (blue * under + (edgeB - blue * under) * lit - blue) * share
            }
            const covered = unit(j + 1 - start)
            if (covered < 1) {
              if (r === from) {
                pixels[p] = ((covered * 255) << 24) | (blue << 16) | (green << 8) | red
                continue
              }
              const old = pixels[p]
              red = (old & 255) + (red - (old & 255)) * covered
              green = ((old >> 8) & 255) + (green - ((old >> 8) & 255)) * covered
              blue = ((old >> 16) & 255) + (blue - ((old >> 16) & 255)) * covered
            }
          }
          const n = NOISE[(noise + j * 7) & 4095]
          pixels[p] = 0xff000000 | ((blue + n) << 16) | ((green + n) << 8) | (red + n)
        }
        // The rest has no edges, and nearly all pixels are here.
        if (j >= end) continue
        if (next < 0) {
          const flat = 0xff000000 | (b0 << 16) | (g0 << 8) | r0
          for (; j < end; j++, p += width) pixels[p] = flat
          continue
        }
        let d = (j - crest) | 0
        let a = shadow - j
        if (glass) {
          for (; j < end; j++, p += width, d++, a--) {
            const n = NOISE[(noise + j * 7) & 4095]
            const s = shine[d] * glow
            const at = a > none ? none : a < 0 ? 0 : a
            pixels[p] =
              0xff000000 |
              (((b0 + deepB[d] * gain + s) * leftB[at] + n) << 16) |
              (((g0 + deepG[d] * gain + s) * leftG[at] + n) << 8) |
              ((r0 + deepR[d] * gain + s) * leftR[at] + n)
          }
        } else {
          for (; j < end; j++, p += width, d++, a--) {
            const n = NOISE[(noise + j * 7) & 4095]
            const f = deepR[d]
            const at = a > none ? none : a < 0 ? 0 : a
            pixels[p] = 0xff000000 | ((b0 * f * leftB[at] + n) << 16) | ((g0 * f * leftG[at] + n) << 8) | (r0 * f * leftR[at] + n)
          }
        }
      }
    }

    if (from === LLAMA_AFTER) {
      // The glass before the llama throws its shadow on it.
      const reach = 22 * layout.scale
      const far = Math.ceil(reach * 3 * ratio)
      for (let i = Math.max(0, neck.from + neck.pad); i < Math.min(width, neck.to - neck.pad); i++) {
        const crest = (high - crests[from][i]) * ratio
        const stop = Math.floor((high - tops[from][i]) * ratio)
        for (let j = Math.max(0, stop - far); j < stop; j++) {
          const on = neck.sharp[(j + neck.pad + ride) * neck.width + i - neck.from]
          if (on) pixels[j * width + i] = ((on * 0.45 * 255 * SHADE[Math.min(SHADE.length - 1, crest - j) | 0]) << 24) | PLUM_SHADE
        }
      }
    }
    context.putImageData(image, 0, 0)
  }

  /** Tables for the neck behind each frosted sheet, by depth below its crest. */
  let FROST: Record<number, { soft: Float32Array; keep: Float32Array; tone: Float32Array[]; dip: Float32Array }> = {}
  let SHADE = new Float32Array()
  function frost() {
    const { scale } = layout
    const depths = Math.max(...panes.map((one) => one.height)) + 4
    const down = (read: (below: number) => number) => Float32Array.from({ length: depths }, (_, d) => read(d / ratio))
    SHADE = down((away) => shadeAt(away, 22 * scale))
    FROST = {}
    SHEETS.forEach(({ glass }, index) => {
      if (!glass) return
      const t = (below: number) => below / (FROST_DEPTH * scale)
      const tone = (c: number) => (below: number) => {
        const n = Math.min(0.999, t(below)) * 4
        const low: Rgb = NECK[n | 0]
        return low[c] + (NECK[Math.min(4, (n | 0) + 1)][c] - low[c]) * (n % 1)
      }
      FROST[index] = {
        soft: down((b) => (glass.neck < 0.9 ? 1 : smooth(-0.08, 0.36, t(b)))),
        keep: down((b) => glass.neck * (1 - 0.4 * smooth(0.55, 1.3, t(b)))),
        tone: [0, 1, 2].map((c) => down(tone(c))),
        dip: down((b) => 26 * scale * ratio * Math.exp(-b / (14 * scale))),
      }
    })
  }

  function draw() {
    const ride = 3.2 * layout.scale * Math.sin(time * 0.72)
    parts.llama.style.transform = `translate3d(0, ${(-ride).toFixed(3)}px, 0)`
    parts.lids.setAttribute('transform', `translate(0 ${(43 * (blink - 1)).toFixed(2)})`)
    parts.lids.setAttribute('visibility', blink > 0.001 ? 'visible' : 'hidden')
    measure()
    const moved = Math.round(ride * ratio)
    paint(panes[0], 0, LLAMA_AFTER, moved)
    paint(panes[1], LLAMA_AFTER, SHEETS.length, moved)
  }

  function lay() {
    prepare()
    frost()
    draw()
  }

  const handle: FlatHandle = {
    resize(next) {
      layout = next
      paintSky(parts.sky, layout)
      lay()
    },
    start(at) {
      running = true
      if (at !== undefined) [time, life] = [at, EASE_IN_SECONDS]
      lay()
    },
    step(seconds) {
      life += seconds
      // The first moments speed up gently, so the still picture seems to wake.
      time += seconds * smooth(0, 1, life / EASE_IN_SECONDS)
      blinkAge += seconds
      if (life > nextBlink) handle.blink()
      blink = blinkAge < 0.42 ? smooth(0, 0.24, blinkAge) : 1 - smooth(0.42, 1.22, blinkAge)
      for (const ring of rings) ring.age += seconds
      while (rings.length && !ripple(0, rings[0].age, 1)) rings.shift()
      draw()
    },
    poke(x, y) {
      const { x: middle, base, scale } = layout.llama
      const probe = panes[0].context
      probe.setTransform(1, 0, 0, 1, 0, 0)
      if (!probe.isPointInPath(outline, (x - middle) / scale + CUTOUT.middle, CUTOUT.height - (layout.height - y - base) / scale)) return false
      handle.blink()
      if (rings.length < 2 && !rings.some((ring) => ring.age < 1)) rings.push({ x: middle, age: 0 })
      return true
    },
    blink() {
      blinkAge = 0
      nextBlink = life + between(6, 14)
    },
    lower() {
      if (quality === BUDGET.length - 1) return false
      quality++
      lay()
      return true
    },
    full() {
      quality = 0
      lay()
    },
    // The camera stands still here.
    point() {},
    scroll() {},
    state: (): SceneState => ({
      time,
      shifts: SHEETS.map((sheet) => travel(sheet, layout, time)),
      periods: SHEETS.map((sheet) => sheet.period * layout.scale),
      blink,
      turn: 0,
      quality,
      ripples: rings.map((ring) => ripple(ring.x, ring.age, layout.scale) ?? { x: 0, radius: 0, height: 0, width: 90 }),
    }),
    dispose() {},
  }
  handle.resize(first)
  return handle
}
