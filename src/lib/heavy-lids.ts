import '@/styles/heavy-lids.css'

export const HEAVY_LIDS = "'Heavy Lids Dusk'"
/** The font's tide repeats after 1.4 em (WAVELEN in its build script). */
const TIDE_LENGTH = 1.4
const TRIAL = 200

export interface Letter {
  text: string
  /** Left edge, and what kerning adds before the letter; in em. */
  x: number
  gap: number
  width: number
  /** The font's second drawing of a letter, so neighbours never look stamped. */
  alt: boolean
  /** Where the letter stands in the tide, in radians. */
  phase: number
}

export async function loadHeavyLids(text: string) {
  const faces = await document.fonts.load(`1rem ${HEAVY_LIDS}`, text)
  if (!faces.length) throw new Error('Heavy Lids did not load')
}

/**
 * One span per letter lets each have its own axes, but breaks what the font does
 * between letters. So measure the text in one piece, and put that back by hand.
 */
export function splitLetters(text: string): Letter[] {
  const probe = document.createElement('span')
  probe.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font:${TRIAL}px ${HEAVY_LIDS}`
  probe.textContent = text
  document.body.append(probe)
  const node = probe.firstChild!
  const range = document.createRange()
  const start = probe.getBoundingClientRect().left
  const lefts = [...text].map((_, i) => {
    range.setStart(node, i)
    range.setEnd(node, i + 1)
    return (range.getBoundingClientRect().left - start) / TRIAL
  })
  let pen = 0
  let alt = false
  const letters = [...text].map((letter, i) => {
    alt = /[a-z]/.test(letter) && /[a-z]/.test(text[i - 1] ?? '') && !alt
    probe.textContent = letter
    const width = probe.getBoundingClientRect().width / TRIAL
    const x = lefts[i]
    const gap = x - pen
    pen = x + width
    return { text: letter, x, gap, width, alt, phase: (2 * Math.PI * x) / TIDE_LENGTH }
  })
  probe.remove()
  return letters
}
