// The end of the home page falls asleep. The word stands in the footer's water and
// floats with it; whoever comes near wakes a few letters, which would rather not.
import word from '@/assets/lids/finale.json'
import { EM, type Glyph, type LetterPose, type Word } from '@/lib/lids'

const WORD = word as unknown as Word
/** Strength of the tide in the outlines, and how long it takes to come round. */
const TIDE = 0.4
const TIDE_SECONDS = 4.6
/** How deep the feet stand in the water, in em. Deeper would hide the closed lids. */
const DEPTH = 0.09
/** The full stop is so small that it would drown. */
const FLOATS = 0.02
/** Most letters have no lids: awake, each one also lifts itself a little. */
const LIFT = 0.055
/** How far a pointer is felt, in em. */
const REACH = 0.95
/** Quickness of critically damped springs, so nothing ever overshoots. */
const WAKE = 9
const DOZE = 2.3
const SINK = { quickness: 4, lasts: 1.9 }
/** Letters are heavy: they follow the water a little late, and lean with only part of its slope. */
const FLOAT = 5
const LEAN = { quickness: 3.2, part: 0.6, most: (4.5 * Math.PI) / 180 }

class Spring {
  speed = 0
  constructor(public at: number) {}
  follow(to: number, quickness: number, seconds: number) {
    // The exact solution, so the same motion comes out at any frame rate.
    const away = this.at - to
    const push = (this.speed + quickness * away) * seconds
    const fade = Math.exp(-quickness * seconds)
    this.at = to + (away + push) * fade
    this.speed = (this.speed - quickness * push) * fade
    // It would go on for ever, by less than anybody can see.
    if (Math.abs(this.at - to) < 5e-4 && Math.abs(this.speed) < 1e-3) this.at = to
  }
}

interface Sleeper { glyph: Glyph; middle: number; awake: Spring; want: number; until: number; y?: Spring; tilt: Spring }

export type Surface = (x: number) => number
export type Finale = ReturnType<typeof createFinale>

export function createFinale(asleep: boolean) {
  const sleepers: Sleeper[] = WORD.glyphs.map((glyph) => ({
    glyph,
    middle: (glyph.x + glyph.width / 2) / EM,
    awake: new Spring(asleep ? 0 : 1),
    want: asleep ? 0 : 1,
    until: Infinity,
    tilt: new Spring(0),
  }))
  let sunk = asleep
  let sinkingUntil = 0
  let clock = 0
  const turn = () => ((2 * Math.PI * clock) / TIDE_SECONDS) % (2 * Math.PI)

  return {
    /** Lids sink from left to right, once. */
    sink() {
      if (sunk) return
      sunk = true
      sleepers.forEach((sleeper, i) => (sleeper.until = clock + (SINK.lasts * i) / sleepers.length))
      sinkingUntil = clock + SINK.lasts + 1.5
    },

    sleep() {
      sunk = true
      for (const sleeper of sleepers) Object.assign(sleeper, { awake: new Spring(0), want: 0 })
    },

    /** Something moved at x, y; em from the left end of the word and up from the water line. */
    disturb(x: number, y: number) {
      if (!sunk || Math.abs(y - 0.35) > 2 * REACH) return
      for (const sleeper of sleepers) {
        const nearness = Math.exp(-((x - sleeper.middle) ** 2 + (y - 0.35) ** 2) / REACH ** 2)
        if (nearness < 0.06 || clock < sleeper.until - 1.6) continue
        sleeper.want = Math.max(clock < sleeper.until ? sleeper.want : 0, nearness)
        sleeper.until = clock + 0.7 + 0.8 * nearness
      }
    },

    /** left and size of the word in pixels; water: height of its surface at x. */
    step(seconds: number, left: number, size: number, water: Surface) {
      clock += seconds
      for (const sleeper of sleepers) {
        if (clock > sleeper.until) sleeper.want = 0
        const quickness = sleeper.want > sleeper.awake.at ? WAKE : clock < sinkingUntil ? SINK.quickness : DOZE
        sleeper.awake.follow(sleeper.want, quickness, seconds)
        const x = left + sleeper.middle * size
        // A letter rests on all the water under it, not on one point.
        const reach = Math.max(0.2, sleeper.glyph.width / EM / 2) * size
        const [a, b, c] = [water(x - reach), water(x), water(x + reach)]
        const to = (a + 2 * b + c) / 4
        const lean = LEAN.most * Math.tanh((LEAN.part * Math.atan((c - a) / (2 * reach))) / LEAN.most)
        if (sleeper.y) {
          sleeper.y.follow(to, FLOAT, seconds)
          sleeper.tilt.follow(lean, LEAN.quickness, seconds)
        } else {
          sleeper.y = new Spring(to)
          sleeper.tilt = new Spring(lean)
        }
      }
    },

    /** How every letter stands now; the turn of the tide is the same for all. */
    poses(left: number, size: number): LetterPose[] {
      return sleepers.flatMap(({ glyph, middle, awake, y, tilt }, i) => {
        const sunk = i === sleepers.length - 1 ? FLOATS : DEPTH
        return y
          ? { glyph, x: left + middle * size, y: y.at - (sunk - LIFT * awake.at) * size, tilt: tilt.at, lids: Math.min(1, Math.max(0, 1 - awake.at)), tide: TIDE, turn: turn() }
          : []
      })
    },

    /** For tests and measurements. */
    state: () => sleepers.map(({ awake, y, tilt }) => ({ lids: 100 * (1 - awake.at), y: y?.at, tilt: tilt.at })),
  }
}
