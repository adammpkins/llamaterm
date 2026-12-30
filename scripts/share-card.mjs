// Draws public/share-card.jpg, the picture that link previews show: the site's own hero
// at a fixed moment, with the name, the headline and one short session on its glass.
//
// Usage: npm run build && node scripts/share-card.mjs [folder for the 1280x640 one GitHub wants]
//
// After a change give the file a new name here and in src/content/pages.ts, because apps
// keep old previews for a long time.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

/** Seconds into the waves: the front one leaves the llama's neck free. */
const MOMENT = 3
/** Drawn this much larger, then scaled down, for smooth edges. */
const FINER = 2

// What lt cmd prints, and its question; the command is a plain, correct answer.
const CARD = `
  <div class="card">
    <p class="wordmark">LlamaTerm</p>
    <p class="headline">AI assistant in your terminal</p>
    <pre class="glass"><b>$</b> lt cmd "find files over 100 MB"
Command: find . -type f -size +100M
Run this command? [y/N]: <i></i></pre>
    <p class="line">Open source, for Windows, macOS and Linux</p>
  </div>`

// Everything important keeps 90 pixels from the edges.
const style = (width, height) => `
  header, footer, .hero-text, .hero-switch, main > div > :not(.hero) { display: none !important }
  main { margin: 0 !important }
  .hero { width: ${width}px; height: ${height}px; display: block !important; overflow: hidden }
  .hero-content { display: contents !important }
  .hero-space { position: absolute; left: ${width / 2 + 206}px; width: 330px; height: ${height}px !important }
  .card { position: absolute; left: ${width / 2 - 508}px; top: ${height / 2 - 258}px; width: 684px }
  .card .wordmark { font: 400 118px/1.18 var(--font-display); letter-spacing: var(--heading-tracking) }
  .card .headline { font: 400 46px/1.1 var(--font-display); letter-spacing: var(--heading-tracking); margin-top: 6px }
  .card .glass { font: 500 27px/1.6 var(--font-code); margin-top: 38px; padding: 22px 32px; color: var(--terminal-fg) }
  .card b { color: var(--terminal-prompt) }
  .card i { display: inline-block; width: 0.55em; height: 1.1em; vertical-align: -0.2em; background: var(--dusk-pink) }
  .card .line { font: 500 27px/1.4 var(--font-body); margin-top: 28px }`

const server = await preview({ preview: { port: 4399, strictPort: true } })
const browser = await chromium.launch({ args: process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : [] })

async function draw(width, height, file) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: FINER })
  await page.addInitScript((css) => {
    document.addEventListener('DOMContentLoaded', () => {
      document.head.append(Object.assign(document.createElement('style'), { textContent: css }))
    })
  }, style(width, height))
  await page.goto('http://localhost:4399/llamaterm/')
  await page.locator('[data-testid=scene][data-live=true][data-drawn-by=webgl]').waitFor()
  await page.waitForTimeout(1000)
  await page.evaluate(
    async ([card, moment]) => {
      const { scene } = document.querySelector('[data-testid=scene]')
      window.requestAnimationFrame = () => 0
      await new Promise((resolve) => setTimeout(resolve, 50))
      scene.step(moment - scene.state().time)
      document.querySelector('.hero').insertAdjacentHTML('beforeend', card)
      await document.fonts.ready
    },
    [CARD, MOMENT],
  )
  await page.waitForTimeout(200)
  const large = (await page.screenshot()).toString('base64')
  const jpeg = await page.evaluate(
    async ([large, width, height]) => {
      const image = new Image()
      image.src = `data:image/png;base64,${large}`
      await image.decode()
      const canvas = Object.assign(document.createElement('canvas'), { width, height })
      const context = canvas.getContext('2d')
      context.imageSmoothingQuality = 'high'
      context.drawImage(image, 0, 0, width, height)
      return canvas.toDataURL('image/jpeg', 0.92).split(',')[1]
    },
    [large, width, height],
  )
  writeFileSync(file, Buffer.from(jpeg, 'base64'))
  await page.close()
  console.log(file)
}

try {
  await draw(1200, 630, 'public/share-card.jpg')
  const folder = process.argv[2]
  if (folder) {
    mkdirSync(folder, { recursive: true })
    await draw(1280, 640, join(folder, 'github-social-preview-1280x640.jpg'))
  }
} finally {
  await browser.close()
  await server.close()
}
