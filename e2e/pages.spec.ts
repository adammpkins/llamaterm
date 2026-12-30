import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

// What search engines, link previews and assistants get: most of them run no JavaScript.
const SITE = 'https://adammpkins.github.io/llamaterm/'
const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }
const ROUTES = [
  { path: '', heading: 'AI assistant in your terminal', says: ['It works out of the box with Ollama', 'An agent that asks first', 'lt setup'] },
  { path: 'docs/', heading: 'Documentation', says: ['Generate a shell command', 'Building needs Go', 'lt agent never reports a failed run as success', 'pre_tool'] },
  { path: 'about/', heading: 'About LlamaTerm', says: ['August 2023', 'ask before they run a command', 'MIT License'] },
]
const source = readFileSync('src/content/docs.md', 'utf8').replaceAll('\r\n', '\n').replaceAll('{{version}}', version)
const slug = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
/** The headings of the docs; "#" inside code samples is a comment. */
const headings = source.replace(/^```[\s\S]*?^```/gm, '').match(/^#+ .+$/gm)!.map((line) => line.replace(/^#+ /, ''))

const head = (page: Page) =>
  page.evaluate(() =>
    [...document.head.querySelectorAll('title, [data-page-head]')].map((element) =>
      [element.localName, ...[...element.attributes].filter(({ name }) => name !== 'data-page-head').map(({ name, value }) => `${name}=${value}`), element.textContent].join(' '),
    ),
  )
const content = (page: Page, selector: string, attribute = 'content') => page.locator(`head ${selector}`).getAttribute(attribute)

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  for (const { path, heading, says } of ROUTES) {
    test(`/${path} is a complete page`, async ({ page }) => {
      const response = (await page.goto(`./${path}`))!
      expect(response.status()).toBe(200)
      expect(response.request().redirectedFrom()).toBeNull()
      await expect(page.locator('h1')).toHaveCount(1)
      await expect(page.locator('h1')).toHaveText(heading)
      await expect(page.locator('h1')).toBeVisible()
      const text = (await page.locator('main').innerText()).replace(/\s+/g, ' ')
      for (const words of says) expect(text).toContain(words)

      const levels = await page.locator('h1, h2, h3, h4, h5, h6').evaluateAll((all) => all.map((element) => Number(element.localName[1])))
      levels.forEach((level, i) => expect(level - (levels[i - 1] ?? 0), `heading ${i}`).toBeLessThanOrEqual(1))
      await expect(page.locator('img:not([alt])')).toHaveCount(0)
      await expect(page.locator('main pre:not([aria-hidden], .sr-only, [aria-hidden] *) > code:not([class*=language-]):not(:has(wbr))')).toHaveCount(0)
    })

    test(`/${path} describes itself`, async ({ page, request }) => {
      await page.goto(`./${path}`)
      const url = SITE + path
      const title = await page.title()
      const description = (await content(page, 'meta[name=description]'))!
      expect(title).toContain('LlamaTerm')
      expect(title.length).toBeLessThanOrEqual(60)
      expect(description.length).toBeGreaterThan(80)
      expect(description.length).toBeLessThanOrEqual(160)
      expect(await content(page, 'link[rel=canonical]', 'href')).toBe(url)
      expect(await content(page, 'meta[name=robots]')).not.toContain('noindex')
      expect(await content(page, 'meta[name=google-site-verification]')).toMatch(/^rC998/)
      for (const [name, value] of Object.entries({ url, title, description, site_name: 'LlamaTerm' })) {
        expect(await content(page, `meta[property="og:${name}"]`)).toBe(value)
      }
      expect(await content(page, 'meta[name="twitter:title"]')).toBe(title)
      expect(await content(page, 'meta[name="twitter:description"]')).toBe(description)

      // The share card, and what the file really is.
      expect(await content(page, 'meta[name="twitter:card"]')).toBe('summary_large_image')
      const image = (await content(page, 'meta[property="og:image"]'))!
      expect(image.startsWith(SITE)).toBe(true)
      expect(await content(page, 'meta[name="twitter:image"]')).toBe(image)
      const file = await request.get(`./${image.slice(SITE.length)}`)
      expect(file.status()).toBe(200)
      expect(file.headers()['content-type']).toBe(await content(page, 'meta[property="og:image:type"]'))
      expect(await content(page, 'meta[property="og:image:width"]')).toBe('1200')
      expect(await content(page, 'meta[property="og:image:height"]')).toBe('630')
      expect((await file.body()).length).toBeLessThan(300_000)
      const alt = (await content(page, 'meta[property="og:image:alt"]'))!
      expect(alt).toMatch(/LlamaTerm/)
      expect(await content(page, 'meta[name="twitter:image:alt"]')).toBe(alt)
      // Under the old name too: previews made before still ask for it.
      expect((await request.get('./og-image.png')).status()).toBe(200)

      for (const link of await page.locator('head link[rel=alternate]').all()) {
        const alternate = await request.get(`./${(await link.getAttribute('href'))!.slice(SITE.length)}`)
        expect(alternate.status()).toBe(200)
        expect(alternate.headers()['content-type']).toContain(await link.getAttribute('type'))
      }
      await page.goto(`./${image.slice(SITE.length)}`)
      expect(await page.locator('img').evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])).toEqual([1200, 630])
    })

    test(`/${path} has structured data that says only what is true`, async ({ page }) => {
      await page.goto(`./${path}`)
      const text = (await page.locator('head script[type="application/ld+json"]').textContent())!
      expect(text).not.toMatch(/aggregateRating|ratingValue|"review|interactionStatistic|userCount/i)
      const graph: Record<string, unknown>[] = JSON.parse(text)['@graph']
      const find = (type: string) => graph.find((item) => item['@type'] === type)
      expect(find('WebSite')).toMatchObject({ url: SITE })
      expect(find('SoftwareApplication')).toMatchObject({ softwareVersion: version, operatingSystem: 'Windows, macOS, Linux' })
      expect(find('SoftwareApplication')!.downloadUrl).toContain(`/releases/tag/v${version}`)
      // Everything that is pointed at is there.
      const ids = graph.map((item) => item['@id'])
      for (const [, id] of text.matchAll(/\{"@id":"([^"]+)"\}/g)) expect(ids).toContain(id)
      if (path) {
        const crumbs = find('BreadcrumbList')!.itemListElement as { item: string }[]
        expect(crumbs.map(({ item }) => item)).toEqual([SITE, SITE + path])
        expect(find(path === 'docs/' ? 'TechArticle' : 'AboutPage')).toMatchObject({ url: SITE + path })
      } else {
        expect(find('SoftwareSourceCode')).toMatchObject({ programmingLanguage: 'Go' })
      }
    })
  }

  test('no two pages share a title or a description', async ({ page }) => {
    const seen = new Set<string>()
    for (const { path } of ROUTES) {
      await page.goto(`./${path}`)
      seen.add(await page.title()).add((await content(page, 'meta[name=description]'))!)
    }
    expect(seen.size).toBe(2 * ROUTES.length)
  })

  test('links and files inside the site lead somewhere, without a redirect', async ({ page, request }) => {
    const found = new Set<string>()
    for (const path of [...ROUTES.map((route) => route.path), 'no-such-page']) {
      await page.goto(`./${path}`)
      const all = await page.locator('a[href]:not([href="#main"]), link[href]:not([rel=canonical], [rel=alternate]), script[src], img').evaluateAll((elements) =>
        elements.flatMap((element) => [(element as HTMLAnchorElement).href || (element as HTMLScriptElement).src, ...((element as HTMLImageElement).srcset ?? '').split(', ').map((part) => part && new URL(part.split(' ')[0], location.href).href)]),
      )
      all.filter((url) => url && new URL(url).origin === new URL(page.url()).origin).forEach((url) => found.add(url))
    }
    expect(found.size).toBeGreaterThan(50)
    const bodies = new Map<string, string>()
    for (const url of found) {
      const [address, id] = url.split('#')
      if (!bodies.has(address)) {
        const response = await request.get(address, { maxRedirects: 0 })
        expect(response.status(), address).toBe(200)
        bodies.set(address, await response.text())
      }
      if (id) expect(bodies.get(address)!.includes(`id="${id}"`), url).toBe(true)
    }
  })

  test('the docs file has every section, table and sample of docs.md', async ({ page }) => {
    await page.goto('./docs/')
    expect(headings.length).toBeGreaterThan(30)
    const shown = await page.locator('article :is(h2, h3)').evaluateAll((all) => all.map((element) => [element.id, element.textContent!.trim()]))
    expect(shown).toEqual(headings.map((title) => [slug(title), title]))
    const samples = [...source.matchAll(/^```(\w+)\n([\s\S]*?)\n```$/gm)].map(([, lang, code]) => [`language-${lang}`, code])
    expect(await page.locator('article pre > code').evaluateAll((all) => all.map((element) => [element.className, element.textContent]))).toEqual(samples)
    await expect(page.locator('article table')).toHaveCount(source.match(/^\|[-| :]+\|$/gm)!.length)
  })

  test("every system's install command can be read", async ({ page }) => {
    await page.goto('./')
    const commands = page.locator('pre.command')
    await expect(commands).toHaveCount(3)
    for (const command of await commands.all()) await expect(command).toBeVisible()
    const boxes = await page.getByRole('tabpanel').evaluateAll((all) => all.map((element) => element.getBoundingClientRect().toJSON()))
    expect(boxes[1].top).toBeGreaterThanOrEqual(boxes[0].bottom)
    expect(boxes[2].top).toBeGreaterThanOrEqual(boxes[1].bottom)
    // The whole folder is code, not only its first two letters.
    for (const [i, folder] of ['lt\\bin', 'lt/bin', 'lt/bin'].entries())
      await expect(page.getByRole('tabpanel').nth(i).getByText(folder, { exact: true })).toHaveJSProperty('tagName', 'CODE')
  })

  for (const path of ['no-such-page', 'docs/no-such-page', 'assets/', 'about.html']) {
    test(`/${path} is a real 404 that nobody indexes`, async ({ page }) => {
      expect((await page.goto(`./${path}`))!.status()).toBe(404)
      await expect(page.locator('h1')).toHaveText('Page not found')
      expect(await content(page, 'meta[name=robots]')).toBe('noindex')
      await expect(page.locator('head :is(link[rel=canonical], script[type="application/ld+json"])')).toHaveCount(0)
      await expect(page.getByRole('main').getByRole('link', { name: 'Go home' })).toHaveAttribute('href', '/llamaterm/')
    })
  }
})

test('addresses without the slash redirect to the one named canonical', async ({ request }) => {
  for (const path of ['docs', 'about']) {
    const response = await request.get(`./${path}`, { maxRedirects: 0 })
    expect(response.status()).toBe(301)
    expect(response.headers().location).toBe(`/llamaterm/${path}/`)
  }
})

test('the sitemap lists every page and nothing else', async ({ request }) => {
  const sitemap = await (await request.get('./sitemap.xml')).text()
  expect([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url)).toEqual(ROUTES.map(({ path }) => SITE + path))
})

test('the plain text files carry the whole docs, for this version', async ({ request }) => {
  const text = async (file: string) => (await request.get(`./${file}`)).text()
  for (const file of ['docs.md', 'llms-full.txt']) {
    const full = await text(file)
    expect(full).toMatch(/^# LlamaTerm/)
    expect(full).toContain(source.trim())
    expect(full).toContain(`for LlamaTerm ${version}.`)
    expect(full).not.toContain('{{')
  }
  const overview = await text('llms.txt')
  expect(overview).toMatch(/^# LlamaTerm\n\n> /)
  const links = [...overview.matchAll(/\]\((.*?)\)/g)].map(([, url]) => url)
  const docs = await text('docs/')
  for (const url of links.filter((url) => url.startsWith(SITE))) {
    const [address, id] = url.slice(SITE.length).split('#')
    expect((await request.get(`./${address}`, { maxRedirects: 0 })).status()).toBe(200)
    if (id) expect(docs).toContain(`id="${id}"`)
  }
  for (const title of source.replace(/^```[\s\S]*?^```/gm, '').match(/^## .+$/gm)!) expect(links).toContain(`${SITE}docs/#${slug(title.slice(3))}`)
})

// --- the file becomes the live page

const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'
const VISITORS = [
  { who: 'anybody', options: {}, paused: false },
  { who: 'somebody on a Mac who paused all motion', options: { userAgent: MAC }, paused: true },
  { who: 'somebody on a phone who asks for reduced motion', options: { viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' as const }, paused: false },
]
for (const { who, options, paused } of VISITORS) {
  for (const path of ['', 'docs/', 'docs/#exit-codes', 'docs/index.html', 'about/', 'no-such-page']) {
    test(`/${path} comes to life as it stands, for ${who}`, async ({ browser, baseURL }) => {
      const context = await browser.newContext({ baseURL, ...options })
      const page = await context.newPage()
      const said: string[] = []
      page.on('pageerror', (error) => said.push(error.message))
      page.on('console', (message) => {
        if (['error', 'warning'].includes(message.type()) && message.location().url !== page.url() && !/GPU stall|WebGL/.test(message.text())) said.push(message.text())
      })
      await page.addInitScript((paused) => {
        if (paused) localStorage.setItem('lt-motion-paused', 'true')
        const probe = Object.assign(window, { shifts: 0, first: undefined as Element | undefined })
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as (PerformanceEntry & { value: number })[]) probe.shifts += entry.value
        }).observe({ type: 'layout-shift', buffered: true })
        // Before the site's own script, which waits for the whole document.
        new MutationObserver((_, observer) => {
          const heading = document.querySelector('h1')
          if (!heading) return
          probe.first = heading
          observer.disconnect()
        }).observe(document, { childList: true, subtree: true })
      }, paused)
      await page.goto(`./${path}`)
      await expect.poll(() => page.locator('#app').evaluate((root) => '__vue_app__' in root)).toBe(true)
      await page.waitForLoadState('networkidle')
      expect(said).toEqual([])
      // Taken over, not drawn again.
      expect(await page.evaluate(() => (window as unknown as { first: Element }).first === document.querySelector('h1'))).toBe(true)
      expect(await page.evaluate(() => (window as unknown as { shifts: number }).shifts)).toBeLessThan(0.01)

      const footer = page.getByRole('contentinfo')
      if (options.reducedMotion) await expect(footer.getByRole('button')).toHaveCount(0)
      else await expect(footer.getByRole('button', { name: paused ? 'Play motion' : 'Pause motion' })).toHaveCount(1)
      if (path === '') await expect(page.getByRole('tab', { name: options.userAgent ? 'macOS' : 'Windows' })).toHaveAttribute('data-state', 'active')
      if (path === 'docs/index.html') expect(new URL(page.url()).pathname).toBe('/llamaterm/docs/')
      if (path === 'docs/#exit-codes' && !options.viewport) {
        await expect(page.getByRole('navigation', { name: 'Documentation' }).getByRole('link', { name: 'Exit codes' })).toHaveAttribute('aria-current', 'location')
        await expect(page.locator('#exit-codes')).toBeInViewport()
      }
      if (path === 'no-such-page') await expect(page.locator('main')).toContainText('There is nothing at /no-such-page.')
      await context.close()
    })
  }
}

test('the right install command shows before the script has arrived', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, userAgent: MAC })
  const page = await context.newPage()
  await page.route('**/assets/index-*.js', (route) => route.abort())
  await page.goto('./')
  await expect(page.locator('pre.command').filter({ visible: true })).toHaveAttribute('aria-label', 'macOS install command')
  await context.close()
})

test('the head of a page is the same when reached by a link', async ({ page }) => {
  const expected: Record<string, string[]> = {}
  for (const { path } of ROUTES) {
    await page.goto(`./${path}`)
    expected[path] = await head(page)
  }
  const nav = page.getByRole('navigation', { name: 'Main' })
  for (const [name, path] of [['Docs', 'docs/'], ['Home', ''], ['About', 'about/']]) {
    await nav.getByRole('link', { name }).click()
    await expect(page).toHaveURL(new RegExp(`/llamaterm/${path}$`))
    await expect.poll(() => head(page)).toEqual(expected[path])
  }
})

test('the docs and three.js are not part of the first view', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const seen: string[] = []
  page.on('request', (request) => seen.push(request.url()))
  await page.goto('./')
  await page.waitForLoadState('networkidle')
  expect(seen.filter((url) => /\/(docs|DocsView|scene)-[^/]*\.js$/.test(url))).toEqual([])
  await page.keyboard.press('Control+k')
  await expect(page.getByRole('option').first()).toBeVisible()
  expect(seen.filter((url) => /\/docs-[^/]*\.js$/.test(url))).toHaveLength(1)
})
