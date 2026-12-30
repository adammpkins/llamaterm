# LlamaTerm website

[![Deploy static content to Pages](https://github.com/adammpkins/llamaterm/actions/workflows/deploy.yml/badge.svg)](https://github.com/adammpkins/llamaterm/actions/workflows/deploy.yml)

The site at <https://adammpkins.github.io/llamaterm/>, for
[LlamaTerm](https://github.com/adammpkins/llama-terminal-completion).

Vue 3 and TypeScript, Vite, Tailwind CSS, shadcn-vue, lucide icons and three.js. Needs Node 22.12+ or 24.

```sh
npm ci
npm run dev          # http://localhost:5173/llamaterm/
npm run build        # type check and build into dist/
npm run typecheck
npm run preview      # serve the build as GitHub Pages does

npx playwright install chromium   # once
npm run test:e2e                  # builds, then tests on port 4317 (E2E_PORT to change)
```

## Where things live

| What | File |
|---|---|
| Every colour, blur, radius, border, shadow, font and motion value | `src/styles/tokens.css` |
| The heading font, Woolhem | `src/styles/heading-font.css`, the only place that names it; file and licence in `src/assets/fonts/` |
| Heavy Lids, for the 404 page, `:llama:` in the search and the last word of the home page | outlines in `src/assets/lids/`, taken from the font once by `scripts/extract-lids.py` and drawn by `src/lib/lids.ts` and `src/components/LidsWord.vue`; the font itself is not loaded |
| The footer's water, on every page | `src/scene/water.ts` (rows, speeds, shapes), `src/scene/water-paint.ts` (drawing), `src/components/FooterWaves.vue` |
| The last word (floating, tide, waking) | `src/scene/finale.ts`; its size is `--finale-size` in `src/styles/tokens.css`, its text is in `scripts/extract-lids.py` |
| The pause switch: in the footer, and in the hero for the keyboard | `src/components/MotionSwitch.vue`; the setting is in `src/composables/useMotion.ts` |
| Waves, sky and layout of the hero, as numbers | `src/scene/stage.ts` (the live scene and the lighter one both read them) |
| The three.js scene | `src/scene/scene.ts`, `shaders.ts` and `llama-geometry.ts`; `src/components/HeroScene.vue` loads it |
| The lighter hero: the still for reduced motion, and the moving picture without WebGL or where the live scene stays slow | `src/scene/flat.ts` and `src/components/HeroFlat.vue` |
| When the hero counts as slow | `src/scene/pace.ts` |
| The llama's outline | `src/scene/llama-outline.ts`, traced from the logo by `scripts/trace-llama.py` |
| The logo | `src/components/Logo.vue`; its sizes are `--mark-*` in `src/styles/tokens.css`, its files come from `scripts/export-mark.py` |
| Docs text | `src/content/docs.md` |
| Demo scripts | `src/content/scenarios.ts` |
| Install commands | `src/content/install.ts` |
| Titles, descriptions, link previews and structured data of the pages | `src/content/pages.ts` |
| `llms.txt`, `llms-full.txt`, `docs.md` and `sitemap.xml` | made by the build from the content above: `src/content/plain.ts` |
| Writing each page into its own HTML file | `build/prerender.ts` with `src/entry-server.ts` |
| The picture in link previews | `public/share-card.jpg`, drawn from the site by `scripts/share-card.mjs` (`og-image.png` is the old one, kept for old previews) |

Nothing is loaded from another host: fonts, scripts and pictures come from npm or this repo through the build, and a
test fails on any foreign request.

Pushing to `main` deploys, once the tests in `e2e/pages.spec.ts` have passed. Pull requests are built and tested but not deployed.
