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
| The three.js scene | `src/scene/scene.ts` (the CSS fallback shapes are in `src/components/SceneBackground.vue`) |
| The logo | `src/components/Logo.vue` |
| Docs text | `src/content/docs.md` |
| Demo scripts | `src/content/scenarios.ts` |
| Install commands | `src/content/install.ts` |
| The ASCII llama | `src/content/llama.ts` (kept character for character) |

Pushing to `main` deploys. Pull requests are built but not deployed.
