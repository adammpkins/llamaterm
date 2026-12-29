// The footer's water: three rows of waves, nearest last, as plain numbers. Each is
// a sum of waves that travel the same way at slightly different speeds, so its
// shape is never quite the same twice. Pixels, seconds, heights above the bottom.

export interface Wave { length: number; height: number; speed: number; phase: number }
export interface Row { crest: number; fill: string; waves: Wave[] }

const row = (crest: number, fill: string, speed: number, waves: [length: number, height: number, pace: number, phase: number][]): Row => ({
  crest,
  fill,
  waves: waves.map(([length, height, pace, phase]) => ({ length, height, speed: speed * pace, phase })),
})

/** Neighbours move in opposite directions; nearer rows are faster. */
export const WATER: Row[] = [
  row(78, '--footer-row-1', -38, [[610, 8, 0.9, 0.4], [390, 5, 1.12, 2.2], [260, 2.2, 1.3, 4]]),
  row(50, '--footer-row-2', 50, [[720, 7.5, 0.9, 3.1], [430, 5.5, 1.1, 0.6], [310, 3, 1.3, 1.9]]),
  row(22, '--footer-ground', -62, [[840, 6, 0.9, 2.2], [520, 4, 1.1, 5.1], [330, 2, 1.3, 0.3]]),
]
/** The row the last word rides on. */
export const FRONT = WATER[1]

/** size: 1 on wide screens, smaller where waves must be shorter and lower. */
export function heightAt({ crest, waves }: Row, x: number, seconds: number, size: number) {
  let up = crest
  for (const { length, height, speed, phase } of waves) {
    up += height * size * Math.cos((2 * Math.PI * (x / size - speed * seconds)) / length + phase)
  }
  return up
}

export const waterSize = (width: number) => Math.min(1, Math.max(0.72, 0.5 + width / 2000))
