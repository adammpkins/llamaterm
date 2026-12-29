import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const ROUTES = [
  { path: './', heading: 'AI assistant in your terminal' },
  { path: 'docs', heading: 'Documentation' },
  { path: 'about', heading: 'About LlamaTerm' },
  { path: 'no-such-page', heading: 'Page not found' },
]

const h1 = (page: Page) => page.getByRole('heading', { level: 1 })

function collectProblems(page: Page) {
  const problems: string[] = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text())
  })
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.protocol.startsWith('http') && url.hostname !== 'localhost') problems.push(`third party: ${url}`)
  })
  return problems
}

for (const route of ROUTES) {
  test(`direct load of ${route.path}: renders, no errors, no third parties`, async ({ page }) => {
    const problems = collectProblems(page)
    await page.goto(route.path)
    await expect(h1(page)).toHaveText(route.heading)
    await page.waitForLoadState('networkidle')
    expect(problems).toEqual([])
  })

  test(`accessibility scan of ${route.path}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(route.path)
    await expect(h1(page)).toBeVisible()
    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations).toEqual([])
  })

  for (const width of [360, 768, 1440]) {
    test(`no horizontal scroll on ${route.path} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(route.path)
      await expect(h1(page)).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBe(0)
    })
  }
}

test('a deep link lands on its heading', async ({ page }) => {
  await page.goto('docs#exit-codes')
  const heading = page.locator('#exit-codes')
  await expect(heading).toBeInViewport()
  await expect(heading).toBeFocused()
})

test('mobile menu navigates, closes on Escape and returns focus', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('./')
  const button = page.getByRole('button', { name: 'Open menu' })
  await button.click()
  const menu = page.getByRole('dialog', { name: 'Menu' })
  await expect(menu).toBeVisible()
  expect((await new AxeBuilder({ page }).include('[role=dialog]').analyze()).violations).toEqual([])
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await expect(button).toBeFocused()

  await button.click()
  await menu.getByRole('link', { name: 'About' }).click()
  await expect(menu).toBeHidden()
  await expect(h1(page)).toHaveText('About LlamaTerm')
})

test('install tabs work by keyboard and the copy button copies the shown command', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('./')
  await page.getByRole('tab', { name: 'macOS' }).focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('tab', { name: 'Linux' })).toHaveAttribute('aria-selected', 'true')
  const button = page.getByRole('button', { name: 'Copy Linux install command' })
  await button.click()
  await expect(button).toHaveAttribute('data-state', 'copied')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    'curl -sSL https://raw.githubusercontent.com/adammpkins/llama-terminal-completion/main/install.sh | bash',
  )
})

test('docs search opens with Ctrl+K and goes to the chosen section', async ({ page }) => {
  await page.goto('./')
  await expect(h1(page)).toBeVisible()
  await page.keyboard.press('Control+k')
  const input = page.getByRole('textbox', { name: 'Search the docs' })
  await expect(input).toBeFocused()
  await input.fill('hooks.yaml')
  await expect(page.getByRole('option').first()).toContainText('Hooks')
  expect((await new AxeBuilder({ page }).include('[role=dialog]').analyze()).violations).toEqual([])
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/docs#hooks$/)
  await expect(page.locator('#hooks')).toBeFocused()
})

test('docs search says when nothing matches and gives focus back', async ({ page }) => {
  await page.goto('docs')
  const button = page.getByRole('button', { name: /^Search the docs/ })
  await button.click()
  await page.getByRole('textbox', { name: 'Search the docs' }).fill('zzzz')
  await expect(page.getByRole('status').filter({ hasText: 'Nothing matches' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(button).toBeFocused()
})

test('reduced motion shows the finished state at once, without WebGL', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('./')
  await expect(page.getByRole('img', { name: /ASCII art/ })).toHaveAttribute('data-assembling', 'false')
  await expect(page.getByTestId('terminal-output')).toHaveAttribute('data-done', 'true')
  await page.waitForTimeout(600)
  await expect(page.getByTestId('scene')).toHaveAttribute('data-live', 'false')
  await expect(page.locator('canvas')).toHaveCount(0)
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
})

test('the page is usable when WebGL is missing', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.goto('./')
  await expect(h1(page)).toBeVisible()
  await page.waitForTimeout(800)
  await expect(page.getByTestId('scene')).toHaveAttribute('data-live', 'false')
  await expect(page.locator('canvas')).toHaveCount(0)
})

test('the llama assembles once per session and ends as the original art', async ({ page }) => {
  await page.goto('./')
  const llama = page.getByRole('img', { name: /ASCII art/ })
  await expect(llama).toHaveAttribute('data-assembling', 'true')
  await expect(page.getByRole('button', { name: 'Copy Windows install command' })).toBeEnabled()
  await expect(llama).toHaveAttribute('data-assembling', 'false', { timeout: 3000 })

  // Laid over each other, the face and eye layers must give back every character.
  const [face, eyes] = await llama.locator('pre').allTextContents()
  const merged = [...face].map((char, i) => (eyes[i] !== ' ' && eyes[i] !== '\n' ? eyes[i] : char)).join('')
  const source = readFileSync('src/content/llama.ts', 'utf8').replace(/\r\n/g, '\n')
  const art = source.slice(source.indexOf('`') + 1, source.lastIndexOf('`'))
  const trim = (text: string) => text.split('\n').map((line) => line.trimEnd())
  expect(trim(merged)).toEqual(trim(art))
  expect(eyes.replace(/\s/g, '').length).toBeGreaterThan(30)

  await page.reload()
  await expect(llama).toHaveAttribute('data-assembling', 'false')
})

test('the terminal demo plays, pauses, replays and stops at the end', async ({ page }) => {
  await page.goto('./')
  const output = page.getByTestId('terminal-output')
  await output.scrollIntoViewIfNeeded()
  await page.getByRole('button', { name: 'Ctrl-G widget' }).click()
  await page.getByRole('button', { name: 'Pause' }).click()
  const paused = await output.textContent()
  await page.waitForTimeout(700)
  expect(await output.textContent()).toBe(paused)
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await expect(output).toHaveAttribute('data-done', 'true', { timeout: 15_000 })
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Replay' }).click()
  await expect(output).toHaveAttribute('data-done', 'false')
})

// axe cannot judge text over a translucent panel above a canvas, so check the
// worst case from the tokens: the panel tint over the brightest scene colour.
test('glass keeps text at AA over the brightest part of the scene', async ({ page }) => {
  await page.goto('about')
  const worst = await page.evaluate(() => {
    const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    const styles = getComputedStyle(document.documentElement)
    const rgba = (name: string) => {
      context.clearRect(0, 0, 1, 1)
      context.fillStyle = styles.getPropertyValue(name).trim()
      context.fillRect(0, 0, 1, 1)
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data
      return [r, g, b, a / 255]
    }
    const luminance = ([r, g, b]: number[]) => {
      const [x, y, z] = [r, g, b].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
      return 0.2126 * x + 0.7152 * y + 0.0722 * z
    }
    const tint = rgba('--glass-bg')
    // White is brighter than anything in the scene, so passing here covers it.
    const panel = [0, 1, 2].map((i) => tint[i] * tint[3] + 255 * (1 - tint[3]))
    const scene = ['--dusk-coral', '--scene-haze', '--dusk-periwinkle'].map(rgba)
    const panels = scene.map((back) => [0, 1, 2].map((i) => tint[i] * tint[3] + back[i] * (1 - tint[3])))
    const ratios = ['--foreground', '--muted-foreground', '--link'].flatMap((name) => {
      const text = luminance(rgba(name))
      return panels.map((behind) => (text + 0.05) / (luminance(behind) + 0.05))
    })
    return { scene: Math.min(...ratios), white: (luminance(rgba('--muted-foreground')) + 0.05) / (luminance(panel) + 0.05) }
  })
  expect(worst.scene).toBeGreaterThanOrEqual(4.5)
  expect(worst.white).toBeGreaterThanOrEqual(4.5)
})
