// Draws words in Heavy Lids Dusk from outlines that scripts/extract-lids.py took
// out of the font. Text whose axes change is redrawn on whole pixels and jerks;
// these points move by fractions of one.

type Path = number[]
interface Shape {
  /** Start, control, end, control, end ...; units of the font, y up. */
  rest: Path[]
  /** What closed lids add to each point. */
  lids?: Path[]
}
export interface Layer extends Shape {
  color?: string
  from?: number
  to?: number
  stops?: [number, string][]
}
export interface Glyph { x: number; width: number; layers: Layer[] }
export interface Word { width: number; glyphs: Glyph[] }

export const EM = 2000
/** The tide lifts what stands at x by a wave of this length and, at 1, height. */
export const TIDE = { length: 2800, height: 128 }

export interface Pose {
  /** 0 awake, 1 asleep. */
  lids: number
  /** Strength of the tide, 0..1, and how far it has run, in radians. */
  tide: number
  turn: number
}

/** A letter on the water: the middle of its foot in pixels, y above the bottom. */
export interface LetterPose extends Pose { glyph: Glyph; x: number; y: number; tilt: number }

const paints = new WeakMap<Layer, CanvasGradient | string>()
function paint(context: CanvasRenderingContext2D, layer: Layer) {
  let fill = paints.get(layer) ?? layer.color
  if (!fill) {
    const gradient = context.createLinearGradient(0, layer.from!, 0, layer.to!)
    for (const [at, color] of layer.stops!) gradient.addColorStop(at, color)
    paints.set(layer, (fill = gradient))
  }
  return fill
}

function trace(context: CanvasRenderingContext2D, { rest, lids }: Shape, pose: Pose, phase: number) {
  const height = pose.tide * TIDE.height
  const turn = phase - pose.turn
  const wave = (2 * Math.PI) / TIDE.length
  context.beginPath()
  rest.forEach((path, n) => {
    const sink = lids?.[n]
    const x = (i: number) => path[i] + (sink ? sink[i] * pose.lids : 0)
    const y = (i: number) => path[i + 1] + (sink ? sink[i + 1] * pose.lids : 0) + height * Math.sin(path[i] * wave + turn)
    context.moveTo(x(0), y(0))
    for (let i = 2; i < path.length; i += 4) context.quadraticCurveTo(x(i), y(i), x(i + 2), y(i + 2))
    context.closePath()
  })
}

/** Draws a glyph at the origin of a context that is scaled to units of the font, y up. */
export function drawGlyph(context: CanvasRenderingContext2D, glyph: Glyph, pose: Pose) {
  const phase = (2 * Math.PI * glyph.x) / TIDE.length
  for (const layer of glyph.layers) {
    trace(context, layer, pose, phase)
    context.fillStyle = paint(context, layer)
    context.fill()
  }
}

/** Sizes a canvas to its box in real pixels, twice the CSS ones at most, and returns the scale. */
export function fitCanvas(canvas: HTMLCanvasElement, width: number, height: number) {
  const ratio = Math.min(2, window.devicePixelRatio)
  const [w, h] = [Math.ceil(width * ratio), Math.ceil(height * ratio)]
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
    // Exactly as many CSS pixels as it has real ones, or it would be resampled.
    canvas.style.width = `${w / ratio}px`
    canvas.style.height = `${h / ratio}px`
  }
  return ratio
}

// Curves for the small scenes; they rest outside 0..1.
export const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t))
  return x * x * (3 - 2 * x)
}
/** Quick at first, then settles. */
export const rise = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3
/** A lid: gives way slowly, drops, and comes to rest softly. */
export const fall = (t: number) => smooth(Math.min(1, Math.max(0, t)) ** 0.9)
