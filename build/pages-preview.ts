import { existsSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Plugin } from 'vite'

/** Lets "vite preview" answer as GitHub Pages does: folders redirect to their slash, and what is not there is a real 404. */
export function pagesPreview(): Plugin {
  return {
    name: 'pages-preview',
    configurePreviewServer(server) {
      const { base, root, build } = server.config
      const out = resolve(root, build.outDir)
      server.middlewares.use((request, response, next) => {
        const [path, query] = request.url!.split('?')
        if (!path.startsWith(base)) return next()
        const file = join(out, decodeURIComponent(path.slice(base.length)))
        const folder = existsSync(file) && statSync(file).isDirectory()
        if (folder && !path.endsWith('/')) {
          response.writeHead(301, { Location: `${path}/${query ? `?${query}` : ''}` }).end()
        } else if (existsSync(folder ? join(file, 'index.html') : file)) {
          next()
        } else {
          response.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }).end(readFileSync(join(out, '404.html')))
        }
      })
    },
  }
}
