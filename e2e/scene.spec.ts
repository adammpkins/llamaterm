import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { layoutStage, type Ripple, ripple, rippleLift, SHEETS, waveHeight } from '../src/scene/stage'
import { createJudge } from '../src/scene/pace'
import { WATER } from '../src/scene/water'

interface State {
  time: number
  quality: number
  shifts: number[]
  periods: number[]
  blink: number
  turn: number
  ripples: Ripple[]
}
type Element = HTMLElement & { pace: { real: boolean; feed(gap: number): void }; scene: { state(): State; blink(): void; step(seconds: number): void } }

const scene = (page: Page) => page.getByTestId('scene')
const state = (page: Page) => scene(page).evaluate((element) => (element as Element).scene.state())
async function openLive(page: Page) {
  await page.goto('./')
  await expect(scene(page)).toHaveAttribute('data-live', 'true')
}
type Waves = HTMLElement & { water: { seconds: number; finale?: { lids: number; y: number; tilt: number }[] } }
const water = (page: Page) => page.locator('.footer-waves').evaluate((element) => structuredClone({ seconds: (element as Waves).water.seconds, finale: (element as Waves).water.finale }))
const footerSwitch = (page: Page, name: string) => page.getByRole('contentinfo').getByRole('button', { name })

test('neighbouring rows of waves always move in opposite directions', async ({ page }) => {
  await openLive(page)
  let before = await state(page)
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(700)
    const after = await state(page)
    const moved = after.shifts.map((shift, row) => {
      const period = after.periods[row]
      const distance = shift - before.shifts[row]
      return distance - Math.round(distance / period) * period
    })
    expect(moved.length).toBeGreaterThanOrEqual(6)
    for (let row = 0; row + 1 < moved.length; row++) expect(moved[row] * moved[row + 1]).toBeLessThan(0)
    // Slow, but far enough apart that nobody takes it for one common slide.
    const seconds = after.time - before.time
    for (let row = 0; row + 1 < moved.length; row++) expect(Math.abs(moved[row] - moved[row + 1]) / seconds).toBeGreaterThan(45)
    // Rear rows are slower than front ones.
    expect(Math.abs(moved[0])).toBeLessThan(Math.abs(moved[moved.length - 1]))
    before = after
  }
})

for (const [width, height] of [[1280, 720], [1440, 900], [1920, 1080]]) {
  test(`no crest crosses the buttons at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('./')
    await page.evaluate(() => document.fonts.ready)
    const hero = (await page.locator('.hero').boundingBox())!
    const space = (await page.locator('[data-stage]').boundingBox())!
    const layout = layoutStage(hero.width, hero.height, hero.height, space.x - hero.x + space.width / 2)
    const buttons = await page.locator('.hero-text a', { hasText: /Get started|View on GitHub/ }).evaluateAll((all) => all.filter((element) => element.checkVisibility()).map((element) => element.getBoundingClientRect().toJSON()))
    expect(buttons.length).toBe(2)
    for (const { left, right, top, bottom } of buttons) {
      for (const sheet of SHEETS) {
        for (let seconds = 0; seconds < 180; seconds += 0.5) {
          for (const x of [left, (left + right) / 2, right]) {
            const crest = hero.y + hero.height - waveHeight(sheet, layout, x - hero.x, seconds)
            expect(crest > bottom || crest < top, `${crest} between ${top} and ${bottom} after ${seconds} s`).toBe(true)
          }
        }
      }
    }
  })
}

test('no wave ever jumps, over more than a full period', () => {
  const layout = layoutStage(1440, 900, 900, 1028)
  for (const sheet of SHEETS) {
    const around = (sheet.period * layout.scale) / Math.abs(sheet.speed)
    const worst = Array.from({ length: Math.ceil(around * 1.1 * 60) }, (_, i) => i / 60).reduce((most, seconds) => {
      const steps = [0, 700, 1440].map((x) =>
        Math.abs(waveHeight(sheet, layout, x, seconds + 1 / 60) - waveHeight(sheet, layout, x, seconds)),
      )
      return Math.max(most, ...steps)
    }, 0)
    expect(worst).toBeLessThan(0.25)
  }
})

test('pausing stops everything, is remembered, and works by keyboard', async ({ page }) => {
  await openLive(page)
  // The scene has faded in over the still by then.
  await page.waitForTimeout(900)
  const button = scene(page).getByRole('button', { name: 'Pause motion' })
  await button.focus()
  await page.keyboard.press('Enter')
  await expect(scene(page)).toHaveAttribute('data-moving', 'false')
  // The focused button may have scrolled the page, and then the header bar fades in.
  await page.waitForTimeout(400)
  const [first, picture] = [await state(page), await page.screenshot()]
  await page.waitForTimeout(600)
  expect(await state(page)).toEqual(first)
  expect((await page.screenshot()).equals(picture)).toBe(true)

  await page.locator('footer').scrollIntoViewIfNeeded()
  await expect.poll(async () => (await finaleLids(page)).length).toBe(10)
  const waves = await water(page)
  await page.waitForTimeout(400)
  expect(await water(page)).toEqual(waves)

  await page.reload()
  await expect(footerSwitch(page, 'Play motion')).toBeVisible()
  await page.waitForTimeout(2200)
  await expect(page.locator('canvas.hero-live')).toHaveCount(0)
  await scene(page).getByRole('button', { name: 'Play motion' }).press('Enter')
  await expect(scene(page)).toHaveAttribute('data-moving', 'true')
})

test('reduced motion shows a finished still, without WebGL', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('./')
  await expect(page.locator('.hero-still')).toBeVisible()
  await expect(page.getByTestId('terminal-output')).toHaveAttribute('data-done', 'true')
  await page.waitForTimeout(2200)
  await expect(scene(page)).toHaveAttribute('data-live', 'false')
  await expect(page.locator('canvas.hero-live')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /motion/ })).toHaveCount(0)
  expect(await page.evaluate(() => document.getAnimations().filter((animation) => animation.playState === 'running').length)).toBe(0)
})

const threeRequests = (page: Page) => {
  const seen: string[] = []
  page.on('request', (request) => /\/scene-[^/]+\.js/.test(request.url()) && seen.push(request.url()))
  return seen
}
const drawnBy = (page: Page) => scene(page).getAttribute('data-drawn-by')
/** Frames with these gaps in turn, for so many seconds, instead of the real ones. */
const feed = (page: Page, gaps: number[], seconds: number) =>
  scene(page).evaluate(
    (element, { gaps, seconds }) => {
      const { pace } = element as Element
      pace.real = false
      for (let i = 0, spent = 0; spent < seconds * 1000; spent += gaps[i++ % gaps.length]) pace.feed(gaps[i % gaps.length])
    },
    { gaps, seconds },
  )
/** About 25 frames a second. */
const UNEVEN = [30, 42, 55, 40, 27, 50]

test('without WebGL the lighter hero moves instead, and three.js is never loaded', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return /webgl/.test(kind) ? null : (original as (...all: unknown[]) => unknown).call(this, kind, ...rest)
    } as typeof original
  })
  const seen = threeRequests(page)
  await openLive(page)
  expect(await drawnBy(page)).toBe('flat')
  expect(seen).toEqual([])
  const picture = () => page.locator('.hero').screenshot()
  const [before, first] = [await state(page), await picture()]
  await page.waitForTimeout(900)
  const after = await state(page)
  expect((await picture()).equals(first)).toBe(false)
  const moved = after.shifts.map((shift, row) => shift - before.shifts[row] - Math.round((shift - before.shifts[row]) / after.periods[row]) * after.periods[row])
  for (let row = 0; row + 1 < moved.length; row++) expect(moved[row] * moved[row + 1]).toBeLessThan(0)
  // It answers a click, and pauses like the other.
  const llama = (await page.locator('.still-llama').boundingBox())!
  await page.mouse.click(llama.x + llama.width / 2, llama.y + llama.height * 0.4)
  await expect.poll(async () => (await state(page)).blink).toBeGreaterThan(0.5)
  await footerSwitch(page, 'Pause motion').click()
  const still = await state(page)
  await page.waitForTimeout(300)
  expect(await state(page)).toEqual(still)
})

test('a hero that stays slow hands over once, at the same moment, and this visit remembers', async ({ page }) => {
  await openLive(page)
  await feed(page, [16.7], 10)
  expect([await drawnBy(page), (await state(page)).quality]).toEqual(['webgl', 0])
  // One hitch is no pace, and neither is a moment of it.
  await feed(page, [16.7, 16.7, 180, 16.7, 16.7], 0.24)
  await feed(page, [16.7], 3)
  expect([await drawnBy(page), (await state(page)).quality]).toEqual(['webgl', 0])

  const before = await state(page)
  await feed(page, UNEVEN, 12)
  expect(await drawnBy(page)).toBe('flat')
  const after = await state(page)
  expect(after.time - before.time).toBeGreaterThanOrEqual(0)
  expect(after.time - before.time).toBeLessThan(1)
  // The old canvas goes, and with it its context.
  await expect(page.locator('canvas.hero-live')).toHaveCount(0)
  await feed(page, [8], 5)
  expect(await drawnBy(page)).toBe('flat')

  const seen = threeRequests(page)
  await page.reload()
  await expect(scene(page)).toHaveAttribute('data-drawn-by', 'flat')
  expect(seen).toEqual([])
})

test('a screen that shows thirty frames a second keeps the full hero, at full quality', async ({ page }) => {
  await openLive(page)
  await feed(page, [33.3, 33.4, 32.9, 33.6], 20)
  expect([await drawnBy(page), (await state(page)).quality]).toEqual(['webgl', 0])
})

test('the judge of the pace', () => {
  const run = (gaps: number[], seconds: number, steps = 2) => {
    const judge = createJudge()
    const said: string[] = []
    for (let i = 0, spent = 0; spent < seconds * 1000; spent += gaps[i++ % gaps.length]) {
      const verdict = judge.add(gaps[i % gaps.length])
      if (verdict) said.push(verdict)
      if (verdict === 'lower' && steps-- === 0) judge.exhausted()
      if (verdict === 'slow') break
    }
    return said
  }
  const down = ['lower', 'lower', 'lower']
  expect(run([4.2], 10)).toEqual([])
  expect(run([16, 17, 17, 16, 33], 10)).toEqual([])
  expect(run(UNEVEN, 1.1)).toEqual([]) // still warming up
  expect(run(UNEVEN, 10)).toEqual([...down, 'slow'])
  expect(run([33.3], 10)).toEqual([...down, 'full'])
  // Even, but slower than any screen.
  expect(run([70], 10)).toEqual([...down, 'slow'])
  expect(run([400], 20)).toEqual([...down, 'slow'])
  // A window that the browser holds back says nothing.
  expect(run([1000], 30)).toEqual([])
  // A weak card can look like a slow screen, until the best quality is tried again.
  const judge = createJudge()
  const at = (gaps: number[], seconds: number) => {
    const said: string[] = []
    for (let i = 0, spent = 0; spent < seconds * 1000; spent += gaps[i++ % gaps.length]) {
      const verdict = judge.add(gaps[i % gaps.length])
      if (verdict) said.push(verdict)
      if (verdict === 'full') break
    }
    return said
  }
  at([33.3], 2.5)
  judge.exhausted()
  expect(at([33.3], 5)).toEqual(['full'])
  expect(at([50, 66], 1.6)).toEqual(['lower'])
  judge.exhausted()
  expect(at([33.3], 10)).toEqual([])
  // 43 frames a second cost quality, but not the scene.
  expect(run([21, 25], 10)).toEqual(down)
  // Neither do 35, even or not; below 30 it is over.
  expect(run([22, 34, 27, 31], 20)).toEqual(down)
  expect(run([28.5], 20)).toEqual(down)
  expect(run([30, 44, 28, 41], 10)).toEqual([...down, 'slow'])
})

test('the llama blinks when clicked and turns a little towards the pointer', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openLive(page)
  await page.mouse.move(1430, 400)
  await page.waitForTimeout(1500)
  const right = (await state(page)).turn
  await page.mouse.move(5, 400)
  await page.waitForTimeout(1500)
  const left = (await state(page)).turn
  expect(right).toBeGreaterThan(0.01)
  expect(left).toBeLessThan(-0.01)
  for (const turn of [left, right]) expect(Math.abs(turn)).toBeLessThan((8 * Math.PI) / 180)

  await page.mouse.click(1030, 330)
  await expect.poll(async () => (await state(page)).blink, { intervals: [30] }).toBeGreaterThan(0.9)
  await expect.poll(async () => (await state(page)).blink).toBe(0)
})

test('the scene stops off screen and is thrown away on leaving', async ({ page }) => {
  await openLive(page)
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  await page.waitForTimeout(500)
  const still = await state(page)
  await page.waitForTimeout(400)
  expect((await state(page)).time).toBe(still.time)
  await page.getByRole('contentinfo').getByRole('link', { name: 'Docs' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Documentation')
  await expect(page.locator('canvas.hero-live')).toHaveCount(0)
})

test('the footer waves move against each other while on screen', async ({ page }) => {
  await page.goto('about')
  await page.locator('footer').scrollIntoViewIfNeeded()
  await expect(page.locator('.footer-waves')).toHaveAttribute('data-running', 'true')
  const picture = () => page.locator('.footer-waves').screenshot()
  const [before, first] = [await water(page), await picture()]
  await page.waitForTimeout(600)
  expect((await water(page)).seconds - before.seconds).toBeGreaterThan(0.4)
  expect((await picture()).equals(first)).toBe(false)
  expect(WATER.map((row) => Math.sign(row.waves[0].speed))).toEqual([-1, 1, -1])
})

for (const route of ['./', 'docs', 'about', 'no-such-page']) {
  test(`${route}: every request stays on this host, scene included`, async ({ page }) => {
    const foreign: string[] = []
    page.on('request', (request) => {
      const url = new URL(request.url())
      if (url.protocol !== 'data:' && url.protocol !== 'blob:' && url.host !== new URL(page.url()).host && page.url() !== 'about:blank') {
        foreign.push(request.url())
      }
    })
    await page.goto(route)
    if (route === './') await expect(scene(page)).toHaveAttribute('data-live', 'true')
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
    await page.waitForLoadState('networkidle')
    const loaded = await page.evaluate(() => performance.getEntriesByType('resource').map((entry) => new URL(entry.name).host))
    expect(foreign).toEqual([])
    expect(loaded.length).toBeGreaterThan(3)
    expect([...new Set(loaded)]).toEqual([new URL(page.url()).host])
  })

  for (const width of [390, 1440, 1920]) {
    test(`${route}: header, content and footer share their edges at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(route)
      const boxes = await page.evaluate(() =>
        ['header .shell', 'main .shell', 'footer .shell'].flatMap((selector) =>
          // On phones the hero's own .shell has no box: its children take the edges.
          [...document.querySelectorAll(selector)].filter((element) => element.getClientRects().length).map((element) => {
            const { left, right } = element.getBoundingClientRect()
            return `${left} ${right}`
          }),
        ),
      )
      expect(new Set(boxes).size).toBe(1)
      const left = await page.evaluate(() =>
        ['header img', 'main h1', 'footer .ground img'].map((s) => document.querySelector(s)!.getBoundingClientRect().left),
      )
      // On wide screens the docs keep their contents list on the edge.
      if (route !== 'docs' || width < 1024) expect(new Set(left).size).toBe(1)
    })
  }

  test(`${route}: the header is bare at the top and a full-width bar once scrolled`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 420 })
    await page.goto(route)
    const header = page.locator('.site-header')
    const bar = () =>
      header.evaluate((element) => {
        const style = getComputedStyle(element, '::before')
        const { left, width, height } = element.getBoundingClientRect()
        return { opacity: style.opacity, radius: style.borderRadius, sides: style.borderLeftWidth, left, width, height, viewport: document.documentElement.clientWidth }
      })
    const top = await bar()
    expect(top.opacity).toBe('0')
    await page.evaluate(() => scrollTo(0, 200))
    await expect.poll(async () => (await bar()).opacity).toBe('1')
    const scrolled = await bar()
    expect(scrolled).toMatchObject({ radius: '0px', sides: '0px', left: 0, width: scrolled.viewport, height: top.height })
  })
}

test('the install command is on the first screen at 1440x900', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('./')
  await page.evaluate(() => document.fonts.ready)
  const box = (await page.locator('pre.command').first().boundingBox())!
  expect(box.y + box.height).toBeLessThan(900)
})

for (const [width, height] of [[390, 844], [360, 740]]) {
  test(`the llama's face is on the first screen at ${width}x${height}, between the buttons and the install block`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('./')
    await page.evaluate(() => document.fonts.ready)
    const box = async (selector: string) => (await page.locator(selector).filter({ visible: true }).first().boundingBox())!
    const llama = await box('.still-llama')
    const buttons = await box('.hero-buttons')
    const install = await box('.hero-install')
    expect(llama.y).toBeGreaterThan(buttons.y + buttons.height)
    // The muzzle ends at 72 % of the cut-out's height.
    const { muzzle, bottom } = await page.evaluate(() => {
      const stage = document.querySelector('[data-stage]')!.getBoundingClientRect()
      return { muzzle: stage.bottom - stage.height * 0.24 - stage.height * 0.615 * 0.28, bottom: stage.bottom }
    })
    expect(muzzle).toBeLessThan(height)
    expect(install.y).toBeGreaterThanOrEqual(bottom)
    // Keyboard and screen readers get the same order as the eye.
    const stops = await page.locator('.hero').locator('a, button, [role=tab]').filter({ visible: true }).evaluateAll((all) => all.map((element) => element.textContent!.trim()))
    expect(stops.slice(0, 4)).toEqual(['Pause motion', 'Get started', 'View on GitHub', 'Windows'])
  })
}

test('a click sends out a low, soft swell, also when clicked again and again', async ({ page }) => {
  // The formula, over every pair of clicks the scene allows.
  let highest = 0
  let steepest = 0
  for (const scale of [0.5, 1, 1.2]) {
    for (const gap of [1, 1.5, 2.5, 9]) {
      for (let age = 0; age < 4; age += 0.05) {
        const rings = [ripple(0, age, scale), age >= gap ? ripple(0, age - gap, scale) : undefined].filter((ring) => !!ring)
        // The nearest sheet rises most.
        const { z } = SHEETS[SHEETS.length - 1]
        for (let x = 0; x < 1600; x += 8) {
          highest = Math.max(highest, Math.abs(rippleLift(rings, x, z)) / scale)
          steepest = Math.max(steepest, Math.abs(rippleLift(rings, x + 1, z) - rippleLift(rings, x - 1, z)) / 2)
        }
      }
    }
  }
  expect(highest).toBeLessThan(18)
  expect(steepest).toBeLessThan(0.12)
  // Clicks on the live scene stay within what was checked above.
  await page.setViewportSize({ width: 1440, height: 900 })
  await openLive(page)
  for (let i = 0; i < 6; i++) await page.mouse.click(1030, 330)
  await page.waitForTimeout(200)
  expect((await state(page)).ripples.filter((ring) => ring.height > 0).length).toBe(1)
})

test('the demo shows a finished example before it plays', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByTestId('terminal-output')).toHaveAttribute('data-done', 'true')
  await expect(page.getByTestId('terminal-output')).toContainText('Command not executed.')
})

test('the ASCII llama is gone', async ({ page }) => {
  for (const route of ['./', 'about']) {
    await page.goto(route)
    await expect(page.getByRole('img', { name: /ASCII/ })).toHaveCount(0)
    expect(await page.locator('body').textContent()).not.toContain('%%%%')
  }
})

test('headings use the one real weight of the display font, and nothing moves when it arrives', async ({ page }) => {
  await page.goto('./')
  await page.evaluate(() => document.fonts.ready)
  const heading = page.getByRole('heading', { level: 1 })
  await expect(heading).toHaveCSS('font-weight', '400')
  expect(await page.evaluate(() => document.fonts.check('40px Woolhem'))).toBe(true)
  const real = await heading.boundingBox()
  await page.addStyleTag({ content: ":root { --font-display: 'Woolhem Fallback' !important }" })
  // Only where the stand-in, Georgia, is installed.
  test.skip(!(await page.evaluate(() => document.fonts.load('40px "Woolhem Fallback"').then((all) => all.length > 0, () => false))))
  expect(await heading.boundingBox()).toEqual(real)
})

test('the live scene passes the accessibility scan', async ({ page }) => {
  await openLive(page)
  expect((await new AxeBuilder({ page }).exclude('pre').disableRules('color-contrast').analyze()).violations).toEqual([])
})

test('every heading is made of characters the heading font has', async ({ page }) => {
  // What the file covers: ASCII, Latin-1 and common punctuation.
  const covered = /^[\u0020-\u007e\u00a0-\u00ff\u2013\u2014\u2018-\u201a\u201c-\u201e\u2022\u2026\u2122]*$/
  for (const route of ['./', 'docs', 'about', 'no-such-page']) {
    await page.goto(route)
    const headings = await page.locator('h1, h2, h3, .wordmark').allTextContents()
    expect(headings.length).toBeGreaterThan(1)
    for (const heading of headings) expect(heading.trim()).toMatch(covered)
  }
})

/** The treats' chunks: their outlines must not load before they are near. */
const treatRequests = (page: Page) => {
  const seen: string[] = []
  page.on('request', (request) => /finale|TypedLlama|HeavyLids/i.test(request.url()) && request.url().endsWith('.js') && seen.push(request.url()))
  return seen
}
const lids = (page: Page, selector: string, letter = 0) =>
  page.locator(`${selector} canvas`).evaluate((canvas, letter) => (canvas as HTMLElement & { lids(): number[] }).lids()[letter], letter)

const finaleLids = async (page: Page) => ((await water(page)).finale ?? []).map((letter) => letter.lids)
const toTheEnd = (page: Page) => page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))

test('the home page asks for its last word only near its end, and nothing moves when it comes', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const seen = treatRequests(page)
  await openLive(page)
  // Not even with the search open.
  await page.keyboard.press('Control+k')
  await page.getByRole('textbox', { name: 'Search the docs' }).fill('llama')
  await page.keyboard.press('Escape')
  const far = await page.locator('.finale').evaluate((element) => element.getBoundingClientRect().top - innerHeight * 2.6)
  expect(far).toBeGreaterThan(0)
  await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), far)
  await page.waitForTimeout(400)
  expect(seen).toEqual([])

  const height = await page.evaluate(() => document.documentElement.scrollHeight)
  await toTheEnd(page)
  await expect.poll(async () => (await finaleLids(page)).length).toBe(10)
  expect(seen.length).toBe(1)
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height)
})

test('the last word dozes off from left to right, wakes near the pointer and dozes off again', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openLive(page)
  await toTheEnd(page)
  await expect.poll(async () => (await finaleLids(page))[0] ?? 0, { intervals: [50] }).toBeGreaterThan(50)
  const sinking = await finaleLids(page)
  expect(sinking[sinking.length - 1]).toBeLessThan(20)
  await expect.poll(async () => Math.min(...(await finaleLids(page))), { timeout: 6000 }).toBeGreaterThan(95)

  const box = (await page.locator('.finale').boundingBox())!
  const y = box.y + box.height * 0.1
  await page.mouse.move(box.x + 60, y)
  await page.mouse.move(box.x + 40, y)
  await expect.poll(async () => (await finaleLids(page))[0], { intervals: [50] }).toBeLessThan(35)
  const awake = await finaleLids(page)
  expect(awake[awake.length - 1]).toBeGreaterThan(95)
  await expect.poll(async () => Math.min(...(await finaleLids(page))), { timeout: 8000 }).toBeGreaterThan(95)

  // Decoration only: hidden from readers, and in nobody's way.
  await expect(page.locator('footer [aria-hidden=true] .finale')).toHaveCount(1)
  await footerSwitch(page, 'Pause motion').click()
  const still = async () => JSON.stringify(await water(page))
  const before = await still()
  await page.mouse.move(box.x + 80, y)
  await page.waitForTimeout(500)
  expect(await still()).toBe(before)
  await page.getByRole('link', { name: 'Install LlamaTerm' }).click()
  await expect(page).toHaveURL(/docs\/#installation$/)
  await expect(page.locator('.finale')).toHaveCount(0)
})

test('with reduced motion the last word is asleep and still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')
  await toTheEnd(page)
  await expect.poll(async () => new Set(await finaleLids(page))).toEqual(new Set([100]))
  await page.mouse.click(195, 500)
  await page.waitForTimeout(400)
  expect(new Set(await finaleLids(page))).toEqual(new Set([100]))
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
})

test('docs and about never ask for the treats', async ({ page }) => {
  const seen = treatRequests(page)
  for (const route of ['docs', 'about']) {
    await page.goto(route)
    await toTheEnd(page)
    await page.waitForLoadState('networkidle')
  }
  expect(seen).toEqual([])
})

test('the missing page falls asleep and shows the way home', async ({ page }) => {
  await page.goto('no-such-page')
  await expect(page.locator('.asleep')).toContainText('404')
  await expect.poll(() => lids(page, '.asleep')).toBeLessThan(80)
  await expect.poll(() => lids(page, '.asleep'), { timeout: 8000 }).toBe(100)
  await page.getByRole('main').getByRole('link', { name: 'Go home' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('AI assistant')
})

test('with reduced motion the missing page is asleep from the start', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('no-such-page')
  expect(await lids(page, '.asleep')).toBe(100)
  expect(await page.evaluate(() => document.getAnimations().filter((animation) => animation.playState === 'running').length)).toBe(0)
})

test(':llama: typed in the search shows an unamused llama, once, and nothing else changes', async ({ page }) => {
  const seen = treatRequests(page)
  await page.goto('./')
  await page.keyboard.press('Control+k')
  const box = page.getByRole('textbox', { name: 'Search the docs' })
  const scene = page.locator('.unamused')
  const spoken = page.getByRole('dialog').getByText('A llama. It is not amused.')
  // The scene is fetched with the first ":", the llama only with the whole word.
  await box.fill(':')
  await expect.poll(() => seen.length).toBe(1)
  await box.fill(':llama')
  await expect(scene).toHaveCount(0)
  await expect(page.getByRole('status')).toContainText('Nothing matches')

  await box.fill(' :LLama: ')
  await expect(scene).toBeVisible()
  await expect(scene).toHaveAttribute('aria-hidden', 'true')
  await expect(spoken).toHaveCount(1)
  await expect(page.getByRole('dialog')).not.toContainText('Nothing matches')
  // Awake, then asleep; the llama blinks last and everything rests.
  expect(await lids(page, '.caption', 1)).toBeLessThan(50)
  await expect.poll(() => lids(page, '.caption', 1), { intervals: [30] }).toBe(100)
  await expect.poll(() => lids(page, '.typed-llama'), { intervals: [30] }).toBeGreaterThan(60)
  await expect.poll(() => lids(page, '.typed-llama')).toBe(0)
  await page.waitForTimeout(500)
  expect(await scene.evaluate((element) => element.getAnimations({ subtree: true }).filter((animation) => animation.playState === 'running').length)).toBe(0)
  await page.keyboard.press('ArrowDown')
  await expect(box).toBeFocused()

  await box.fill('undo')
  await expect(scene).toHaveCount(0)
  await expect(spoken).toHaveCount(0)
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('[role=option][data-highlighted]')).toHaveCount(1)
  // Typed again, it plays again.
  await box.fill(':llama:')
  await expect(scene).toBeVisible()
  expect(await lids(page, '.caption', 1)).toBeLessThan(50)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(seen.length).toBe(1)
})

for (const width of [360, 390, 1440]) {
  test(`with reduced motion the unamused llama is asleep at once and fits at ${width}px`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height: 800 })
    await page.goto('./')
    await page.keyboard.press('Control+k')
    await page.getByRole('textbox', { name: 'Search the docs' }).fill(':llama:')
    await expect(page.locator('.unamused')).toBeVisible()
    expect(await lids(page, '.caption', 1)).toBe(100)
    // Even without motion the dialog takes a frame to reach its place.
    await expect(async () => {
      const panel = (await page.getByRole('dialog').boundingBox())!
      const llama = (await page.locator('.typed-llama').boundingBox())!
      const caption = (await page.locator('.caption').boundingBox())!
      expect(llama.x).toBeGreaterThan(panel.x + 12)
      expect(caption.x + caption.width).toBeLessThan(panel.x + panel.width - 12)
    }).toPass({ timeout: 2000 })
  })
}

for (const [width, height] of [[1440, 900], [390, 844]]) {
  test(`nothing lies over the scenes, and the footer's switch stops them all, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await openLive(page)
    // The scene's own switch is there for the keyboard only.
    const own = scene(page).getByRole('button', { name: 'Pause motion' })
    const box = () => own.evaluate((element) => ({ width: (element as HTMLElement).offsetWidth, clip: getComputedStyle(element).clipPath, clicks: getComputedStyle(element).pointerEvents }))
    expect(await box()).toEqual({ width: 1, clip: 'inset(50%)', clicks: 'none' })
    await page.locator('body').press('Tab')
    await own.focus()
    expect((await box()).width).toBeGreaterThan(80)
    expect((await box()).clip).toBe('none')
    await own.blur()

    await footerSwitch(page, 'Pause motion').click()
    await expect(page.locator('.footer-waves')).toHaveAttribute('data-running', 'false')
    // On every page, until it is switched on again.
    await page.goto('no-such-page')
    expect(await lids(page, '.asleep')).toBe(100)
    await page.goto('./')
    await expect(page.getByTestId('terminal-output')).toHaveAttribute('data-done', 'true')
    await footerSwitch(page, 'Play motion').click()
    await expect(page.locator('.footer-waves')).toHaveAttribute('data-running', 'true')
    await expect(footerSwitch(page, 'Pause motion')).toBeVisible()
  })
}

for (const width of [320, 360, 390, 1440]) {
  test(`the logo is large, sharp and fits at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('./')
    const marks = () => page.locator('.mark').evaluateAll((all) => all.map((mark) => mark.getBoundingClientRect().width))
    const [header, footer] = await marks()
    expect(header).toBe(width < 768 ? 42 : 48)
    expect(footer).toBeGreaterThan(width < 390 ? 56 : 71)
    expect(await page.locator('header .mark').evaluate((mark: HTMLImageElement) => mark.currentSrc)).toContain(`mark-${header}-`)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
    // The bar keeps its height; on wide screens the mark eases down in it.
    const bar = () => page.locator('.site-header').evaluate((element) => element.getBoundingClientRect().height)
    const before = await bar()
    await toTheEnd(page)
    await expect.poll(async () => Math.round((await marks())[0])).toBe(width < 768 ? 42 : 40)
    expect(await bar()).toBe(before)
  })
}
