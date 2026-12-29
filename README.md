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
npm run preview      # serve the build

npx playwright install chromium   # once
npm run test:e2e                  # builds, then tests on port 4317 (E2E_PORT to change)
```

## Where things live

| What | File |
|---|---|
| Every colour, blur, radius, border, shadow, font and motion value | `src/styles/tokens.css` |
| The heading font, Woolhem | `src/styles/heading-font.css`, the only place that names it; file and licence in `src/assets/fonts/` |
| Heavy Lids, for the 404 page, `:llama:` in the search and the last word of the home page | `src/styles/heavy-lids.css` and `src/lib/heavy-lids.ts`; fetched only when one of them is near |
| The last word (text, tide, waking) | `src/components/Finale.vue`; its width is `--finale-em` in `src/styles/tokens.css` |
| Waves, sky and layout of the hero, as numbers | `src/scene/stage.ts` (the live scene and the still both read them) |
| The three.js scene | `src/scene/scene.ts`, `shaders.ts` and `llama-geometry.ts`; `src/components/HeroScene.vue` loads it |
| Its still, for no WebGL and reduced motion | `src/components/HeroStill.vue` |
| The llama's outline | `src/scene/llama-outline.ts`, traced from the logo by `scripts/trace-llama.py` |
| The logo | `src/components/Logo.vue` |
| Docs text | `src/content/docs.md` |
| Demo scripts | `src/content/scenarios.ts` |
| Install commands | `src/content/install.ts` |

Nothing is loaded from another host: fonts, scripts and pictures come from npm or this repo through the build, and a
test fails on any foreign request.

Pushing to `main` deploys. Pull requests are built but not deployed.
