import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig, type Plugin } from 'vite'
import { pagesPreview } from './build/pages-preview.ts'
import { prerender } from './build/prerender.ts'

// Fonts fetched alongside the script are there for the first paint, so text
// does not reflow when they arrive.
const preloadFonts: Plugin = {
  name: 'preload-latin-fonts',
  transformIndexHtml: {
    order: 'post',
    handler: (_html, context) =>
      Object.keys(context.bundle ?? {})
        .filter((file) => /(-latin-wght-normal|\/Woolhem)-.*\.woff2$/.test(file))
        .map((file) => ({
          tag: 'link',
          attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `/llamaterm/${file}`, crossorigin: '' },
          injectTo: 'head' as const,
        })),
  },
}

export default defineConfig({
  base: '/llamaterm/',
  plugins: [vue(), tailwindcss(), preloadFonts, prerender(), pagesPreview()],
  // The tests want to hear about every difference between a page's file and the live page.
  define: { __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: !!process.env.HYDRATION_DETAILS },
  // three.js is the large chunk; it is only fetched after the first paint.
  build: { chunkSizeWarningLimit: 600 },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
})
