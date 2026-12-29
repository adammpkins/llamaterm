import { expect, test, type Page } from '@playwright/test'

// axe cannot judge text over translucent panels above a canvas, so measure it:
// hide the text, photograph what is behind it, and check the worst pixel.
const HIDE =
  '*, *::before, *::after { color: transparent !important; -webkit-text-fill-color: transparent !important;' +
  ' text-shadow: none !important; text-decoration-color: transparent !important; caret-color: transparent !important; transition: none !important }'

interface Line {
  text: string
  color: string
  large: boolean
  box: [number, number, number, number]
}

/** The lines of text that are on screen and not covered by anything. */
function visibleLines(page: Page) {
  return page.evaluate(() => {
    const lines: Line[] = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const element = node.parentElement!
      const text = node.textContent!.trim()
      if (!text || element.closest('.sr-only, script, noscript, style')) continue
      const style = getComputedStyle(element)
      if (style.visibility === 'hidden') continue
      const size = parseFloat(style.fontSize)
      const range = document.createRange()
      range.selectNodeContents(node)
      // A scrolling code block clips its own text.
      const clip = { left: 0, right: innerWidth }
      for (let up: Element | null = element; up && up !== document.body; up = up.parentElement) {
        if (getComputedStyle(up).overflowX === 'visible') continue
        const box = up.getBoundingClientRect()
        clip.left = Math.max(clip.left, box.left)
        clip.right = Math.min(clip.right, box.right)
      }
      for (const full of range.getClientRects()) {
        const left = Math.max(full.left, clip.left)
        const rect = new DOMRect(left, full.top, Math.min(full.right, clip.right) - left, full.height)
        if (rect.width < 2 || rect.top < 0 || rect.bottom > innerHeight) continue
        // All of the line has to be uncovered, or the header's own pixels get measured.
        const x = rect.left + rect.width / 2
        const covered = [rect.top + 1, rect.top + rect.height / 2, rect.bottom - 1].some((y) => {
          const hit = document.elementFromPoint(x, y)
          return !hit || !(element.contains(hit) || hit.contains(element))
        })
        if (covered) continue
        lines.push({
          text: text.slice(0, 40),
          color: style.color,
          large: size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700),
          box: [rect.left, rect.top, rect.width, rect.height],
        })
      }
    }
    return lines
  })
}

function ratios(page: Page, png: string, lines: Line[]) {
  return page.evaluate(
    async ({ png, lines }) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob())
      const canvas = new OffscreenCanvas(image.width, image.height)
      const context = canvas.getContext('2d', { willReadFrequently: true })!
      context.drawImage(image, 0, 0)
      const probe = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!
      const luminance = (r: number, g: number, b: number) => {
        const [x, y, z] = [r, g, b].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
        return 0.2126 * x + 0.7152 * y + 0.0722 * z
      }
      return lines.map((line) => {
        probe.clearRect(0, 0, 1, 1)
        probe.fillStyle = line.color
        probe.fillRect(0, 0, 1, 1)
        const [r, g, b] = probe.getImageData(0, 0, 1, 1).data
        const ink = luminance(r, g, b)
        const [left, top, width, height] = line.box.map(Math.floor)
        const x = Math.max(0, left)
        const data = context.getImageData(x, top, Math.max(1, Math.min(width, image.width - x)), Math.max(1, height)).data
        let worst = 21
        for (let i = 0; i < data.length; i += 4) {
          const behind = luminance(data[i], data[i + 1], data[i + 2])
          worst = Math.min(worst, (Math.max(ink, behind) + 0.05) / (Math.min(ink, behind) + 0.05))
        }
        return worst
      })
    },
    { png, lines },
  )
}

/** Checks what is on screen now; returns the lines that are hard to read. */
async function measure(page: Page, where: string, totals: { lowest: number; count: number }) {
  const lines = await visibleLines(page)
  const hide = await page.addStyleTag({ content: HIDE })
  const png = (await page.screenshot()).toString('base64')
  await hide.evaluate((node) => (node as Element).remove())
  const failures: string[] = []
  ;(await ratios(page, png, lines)).forEach((ratio, i) => {
    totals.count++
    totals.lowest = Math.min(totals.lowest, ratio)
    if (ratio < (lines[i].large ? 3 : 4.5)) failures.push(`${ratio.toFixed(2)} "${lines[i].text}" ${where}`)
  })
  return failures
}

for (const route of ['./', 'docs', 'about', 'no-such-page']) {
  for (const width of [390, 768, 1440]) {
    test(`rendered text contrast on ${route} at ${width}px`, async ({ page }) => {
      test.setTimeout(240_000)
      await page.setViewportSize({ width, height: width < 700 ? 780 : 900 })
      await page.goto(route)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      const totals = { lowest: 21, count: 0 }
      const failures: string[] = []

      if (route === './') {
        const scene = page.getByTestId('scene')
        await expect(scene).toHaveAttribute('data-live', 'true')
        // Two minutes of waves, so that every crest passes behind the text.
        for (let i = 0; i < 24; i++) {
          await scene.evaluate((element) => {
            const { scene } = element as unknown as { scene: { step(seconds: number): void } }
            scene.step(5.1)
          })
          await page.waitForTimeout(60)
          failures.push(...(await measure(page, `with the waves at ${i}`, totals)))
        }
      }

      const full = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
      // The docs repeat the same look for thousands of pixels, down to the footer.
      const stops = [...Array(Math.ceil(full / 110) + 1).keys()].map((i) => Math.min(i * 110, full))
      for (const y of route === 'docs' ? stops.filter((y) => y < 1600 || y > full - 700) : stops) {
        await page.evaluate((top) => scrollTo(0, top), y)
        await page.waitForTimeout(40)
        failures.push(...(await measure(page, `at scroll ${y}`, totals)))
      }
      console.log(`contrast ${route} ${width}px: lowest ${totals.lowest.toFixed(2)} over ${totals.count} measurements`)
      expect([...new Set(failures)].slice(0, 25)).toEqual([])
    })
  }
}
