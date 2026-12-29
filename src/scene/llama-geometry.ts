// Turns the traced outline into a slab with a rounded edge. The widest ring is
// exactly the traced line, so from the front the shape is the logo's.
import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2 } from 'three'
import { CUTOUT } from './stage'

const BEVEL_STEPS = 9
// Between two curls of wool the edge has a real corner; elsewhere it is smooth.
const CORNER = 0.5

/** Outline points around the middle of the llama, y up from the cut-out's lower edge. */
export const readPoints = (text: string) =>
  text.split(' ').map((pair) => {
    const [x, y] = pair.split(',').map(Number)
    return new Vector2(x - CUTOUT.middle, CUTOUT.height - y)
  })

interface Slab {
  outline: Vector2[]
  hole?: Vector2[]
  /** Width of the rounded edge as seen from the front, and its depth. */
  bevel: number
  rise: number
  /** Depth of the straight side behind the widest ring. */
  side: number
  z: number
}

export function slab({ outline, hole, bevel, rise, side, z }: Slab) {
  const position: number[] = []
  const normal: number[] = []
  const caps: Vector2[][] = []

  for (const [loop, clockwise] of [[outline, false], [hole, true]] as const) {
    if (!loop) continue
    const points = ShapeUtils.isClockWise(loop) === clockwise ? loop : [...loop].reverse()
    const count = points.length
    const at = (i: number) => points[(i + count) % count]
    // Outward normal of each segment (inward to the slab's hole for holes).
    const flat = points.map((point, i) => {
      const d = at(i + 1).clone().sub(point).normalize()
      return new Vector2(d.y, -d.x)
    })
    const bend = (i: number) => {
      const a = flat[(i - 1 + count) % count]
      const b = flat[i % count]
      const middle = a.clone().add(b).normalize()
      return { a, b, middle, sharp: Math.acos(Math.min(1, a.dot(b))) > CORNER, miter: Math.min(1.6, 1 / middle.dot(b)) }
    }
    const bends = points.map((_, i) => bend(i))
    const inset = (i: number, by: number) => {
      const { middle, miter } = bends[(i + count) % count]
      return at(i).clone().addScaledVector(middle, -by * miter)
    }
    caps.push(points.map((_, i) => inset(i, bevel)))

    const rings = [{ by: 0, z: -side, out: 1, up: 0 }]
    for (let step = 0; step <= BEVEL_STEPS; step++) {
      const angle = (step / BEVEL_STEPS) * (Math.PI / 2)
      rings.push({ by: bevel * (1 - Math.cos(angle)), z: rise * Math.sin(angle), out: Math.cos(angle) / bevel, up: Math.sin(angle) / rise })
    }
    for (let i = 0; i < count; i++) {
      const next = bends[(i + 1) % count]
      const left = bends[i].sharp ? bends[i].b : bends[i].middle
      const right = next.sharp ? next.a : next.middle
      for (let r = 0; r + 1 < rings.length; r++) {
        const [low, high] = [rings[r], rings[r + 1]]
        const corner = (ring: typeof low, end: 0 | 1) => {
          const p = inset(i + end, ring.by)
          const n = end ? right : left
          position.push(p.x, p.y, z + ring.z)
          const length = Math.hypot(ring.out, ring.up)
          normal.push((n.x * ring.out) / length, (n.y * ring.out) / length, ring.up / length)
        }
        corner(low, 0), corner(low, 1), corner(high, 1)
        corner(low, 0), corner(high, 1), corner(high, 0)
      }
    }
  }

  const [face, ...holes] = caps
  const all = caps.flat()
  for (const triangle of ShapeUtils.triangulateShape(face, holes)) {
    for (const i of triangle) {
      position.push(all[i].x, all[i].y, z + rise)
      normal.push(0, 0, 1)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3))
  return geometry
}

/** The part of the llama that the distance field covers: left, bottom, width, height. */
export const FIELD: [number, number, number, number] = [-270, -10, 540, 900]
export const REACH = 130

/** How deep each point of the glass lies inside the outline, as 0..255 of REACH. */
export function depthField(outline: Vector2[], columns: number, rowCount: number) {
  const data = new Uint8Array(columns * rowCount)
  const [left, bottom, width, height] = FIELD
  for (let row = 0; row < rowCount; row++) {
    const y = bottom + ((row + 0.5) / rowCount) * height
    for (let column = 0; column < columns; column++) {
      const x = left + ((column + 0.5) / columns) * width
      let nearest = REACH * REACH
      let inside = false
      for (let i = 0; i < outline.length; i++) {
        const a = outline[i]
        const b = outline[(i + 1) % outline.length]
        const [dx, dy] = [b.x - a.x, b.y - a.y]
        if (a.y > y !== b.y > y && x < (dx * (y - a.y)) / dy + a.x) inside = !inside
        const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)))
        nearest = Math.min(nearest, (a.x + t * dx - x) ** 2 + (a.y + t * dy - y) ** 2)
      }
      if (inside) data[row * columns + column] = Math.round((255 * Math.sqrt(nearest)) / REACH)
    }
  }
  return data
}
