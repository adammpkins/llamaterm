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
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied.replace(/\r\n/g, '\n')).toBe(expected('linux', 'amd64'))
})

const BASE = 'https://github.com/adammpkins/llama-terminal-completion/releases/download/v2.1.0'
function expected(system: 'windows' | 'darwin' | 'linux', arch: 'amd64' | 'arm64') {
  const file = `llama-terminal-completion_2.1.0_${system}_${arch}`
  return system === 'windows'
    ? `$r = "${BASE}"\nInvoke-WebRequest "$r/${file}.zip" -OutFile lt.zip\nExpand-Archive lt.zip -DestinationPath lt\n.\\lt\\lt.exe version`
    : `r=${BASE}\ncurl -fsSL "$r/${file}.tar.gz" | tar -xzf - lt\n./lt version`
}

test('every system and processor copies its own release command', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('./')
  const cases = [
    ['Windows', 'Intel or AMD', 'windows', 'amd64'],
    ['Windows', 'ARM64', 'windows', 'arm64'],
    ['macOS', 'Apple silicon', 'darwin', 'arm64'],
    ['macOS', 'Intel', 'darwin', 'amd64'],
    ['Linux', 'Intel or AMD', 'linux', 'amd64'],
    ['Linux', 'ARM64', 'linux', 'arm64'],
  ] as const
  for (const [tab, processor, system, arch] of cases) {
    await page.getByRole('tab', { name: tab }).click()
    await page.getByRole('group', { name: `${tab} processor` }).getByRole('button', { name: processor }).click()
    await page.getByRole('button', { name: `Copy ${tab} install command` }).click()
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText().then((t) => t.replace(/\r\n/g, '\n'))))
      .toBe(expected(system, arch))
  }
})

for (const width of [360, 390, 1440]) {
  test(`install commands wrap between words, with nothing cut off, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('./')
    await page.evaluate(() => document.fonts.ready)
    const boxes = await page.locator('pre.command').evaluateAll((all) =>
      // overflow-wrap is normal, so a word that did not fit would overflow instead of splitting.
      all.map((pre) => [getComputedStyle(pre).overflowWrap, pre.scrollWidth - pre.clientWidth]),
    )
    expect(boxes).toEqual([['normal', 0], ['normal', 0], ['normal', 0]])
  })
}

// In the body font "lt" reads as "It".
const bareCommands = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const element = node.parentElement!
      if (element.closest('code, pre, kbd, script, noscript, style')) continue
      if (/\blt\b/.test(node.textContent!)) found.push(node.textContent!.trim())
    }
    return found
  })

for (const route of ROUTES) {
  test(`the lt command is always in the code font on ${route.path}`, async ({ page }) => {
    await page.goto(route.path)
    await expect(h1(page)).toHaveText(route.heading)
    expect(await bareCommands(page)).toEqual([])
  })
}

test('the lt command is in the code font in search results', async ({ page }) => {
  await page.goto('about')
  await page.keyboard.press('Control+k')
  const input = page.getByRole('textbox', { name: 'Search the docs' })
  for (const query of ['', 'lt', 'agent']) {
    await input.fill(query)
    await expect(page.getByRole('option').first()).toBeVisible()
    expect(await bareCommands(page)).toEqual([])
  }
  await expect(page.getByRole('option').locator('code').first()).toHaveCSS('font-family', /JetBrains/)
})

test('the hero panels share their top and height on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('./')
  const [text, llama] = await page.locator('main .glass').evaluateAll((all) =>
    all.slice(0, 2).map((panel) => {
      const box = panel.getBoundingClientRect()
      return [Math.round(box.top), Math.round(box.height)]
    }),
  )
  expect(llama).toEqual(text)
})

for (const width of [390, 768, 1440]) {
  test(`the terminal demo keeps one height at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('./')
    await page.evaluate(() => document.fonts.ready)
    const output = page.getByTestId('terminal-output')
    const heights = new Set<number>()
    for (const name of ['Get a command', 'Explain an error', 'Run the agent', 'Ctrl-G widget']) {
      await page.getByRole('button', { name, exact: true }).click()
      heights.add(Math.round((await output.boundingBox())!.height))
      await page.waitForTimeout(150)
      heights.add(Math.round((await output.boundingBox())!.height))
    }
    expect(heights.size).toBe(1)
  })
}

test('icons, manifest and share image are served', async ({ page, request }) => {
  await page.goto('./')
  const links = await page
    .locator('link[rel~=icon], link[rel=apple-touch-icon], link[rel=manifest]')
    .evaluateAll((all) => all.map((link) => (link as HTMLLinkElement).href))
  expect(links).toHaveLength(4)
  for (const link of [...links, 'og-image.png', 'icon-512.png']) expect((await request.get(link)).status()).toBe(200)
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    'https://adammpkins.github.io/llamaterm/og-image.png',
  )
  const logo = page.locator('header img')
  expect(await logo.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.clientWidth])).toEqual([192, 36])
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
  const [face, fill, eyes] = await llama.locator('pre').allTextContents()
  const merged = [...face]
    .map((char, i) => (char !== ' ' ? char : fill[i] !== ' ' ? fill[i] : eyes[i]))
    .join('')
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
