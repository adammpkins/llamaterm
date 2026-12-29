// Judges from the gaps between frames whether a scene runs well. It knows nothing
// about the machine: a graphics card's name says little about what it manages.

/** 'lower': give up some quality. 'full': it did not help, so try the best again. 'slow': nothing helped. */
export type Verdict = 'lower' | 'full' | 'slow' | undefined

/** Compiling, uploading and scrolling in are over by then. */
const WARM_UP = 1200
/** New shaders and sizes after a step down. */
const SETTLE = 300
const WINDOW = 1000
/** Slower than this on average costs quality: just under 48 frames a second. */
const EASY = 21
/** Slower than this with the least quality is too slow: 30 frames a second. */
const TOO_SLOW = 1000 / 30
/** Two windows, one after the other. */
const PATIENCE = 2
/** One gap this long is a tab coming back or a page being laid out; several in a row are slow frames. */
const AWAY = 250
/** A browser holding back a window that nobody sees: one frame a second. */
const HELD_BACK = 900

export function createJudge() {
  let rest = WARM_UP
  let gaps: number[] = []
  let spent = 0
  let bad = 0
  let lowest = false
  /** The best quality had its second chance. */
  let retried = false
  let long = false

  return {
    /** Start over: after a pause, a hidden tab, a new size. */
    pause() {
      ;[rest, gaps, spent, bad] = [WARM_UP, [], 0, 0]
    },
    /** The last 'lower' had nothing left to give. */
    exhausted() {
      ;[lowest, rest] = [true, 0]
    },
    /** One gap between two frames, in milliseconds. */
    add(gap: number): Verdict {
      const single = gap > AWAY && !long
      long = gap > AWAY
      if (single || gap > HELD_BACK) return
      if (rest > 0) return void (rest -= gap)
      gaps.push(gap)
      spent += gap
      if (spent < WINDOW) return
      const sorted = gaps.sort((a, b) => a - b)
      ;[gaps, spent] = [[], 0]
      const middle = sorted[sorted.length >> 1]
      // Two hitches in a second are no pace.
      const usual = sorted.length > 4 ? sorted.slice(0, -2) : sorted
      const average = usual.reduce((sum, one) => sum + one, 0) / usual.length
      // Thirty even frames a second, whatever the quality: a slow screen or a battery
      // saver. A struggling machine is uneven, or slower than any screen.
      const even = middle > 32 && middle < 42 && sorted.filter((one) => Math.abs(one - middle) < 2.5).length >= sorted.length * 0.9
      // Such a screen sits right at the limit, and still gets the best quality back.
      if (average <= (lowest && !even ? TOO_SLOW : EASY)) return void (bad = 0)
      if (even && retried) return void (bad = 0)
      if (!lowest) {
        rest = SETTLE
        return 'lower'
      }
      if (even) {
        ;[retried, lowest, rest, bad] = [true, false, SETTLE, 0]
        return 'full'
      }
      if (++bad >= PATIENCE) return 'slow'
    },
  }
}
