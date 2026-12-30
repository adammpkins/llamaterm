import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Plugin, Rolldown } from 'vite'

/** What src/entry-server.ts exports. */
interface Server {
  renderAll(): Promise<{ file: string; name: string; head: string; body: string; modules: string[] }[]>
  files: Record<string, string>
}
type Output = Rolldown.RolldownOutput

/**
 * After the normal build, builds the site once more for Node, renders every page with it
 * and writes the result into dist/: a complete file per page, 404.html, the sitemap and
 * the plain text files.
 */
export function prerender(): Plugin {
  let root = ''
  let base = ''
  return {
    name: 'prerender',
    apply: 'build',
    config: () => ({
      builder: {},
      environments: {
        ssr: {
          resolve: { noExternal: true },
          build: {
            ssr: true,
            write: false,
            rolldownOptions: { input: 'src/entry-server.ts', output: { format: 'es', codeSplitting: false } },
          },
        },
      },
    }),
    configResolved(config) {
      root = config.root.replaceAll('\\', '/')
      base = config.base
    },
    buildApp: {
      order: 'post',
      async handler(builder) {
        const { client, ssr } = builder.environments
        const browser = (await builder.build(client)) as Output
        const node = (await builder.build(ssr)) as Output
        const chunks = browser.output.filter((file) => file.type === 'chunk')
        const out = resolve(client.config.root, client.config.build.outDir)

        /** Style sheets and scripts of a page that index.html does not name already. */
        const linksFor = (modules: string[], template: string) => {
          const wanted = new Set(modules.map((id) => `${root}/${id}`))
          const files = new Set<string>()
          const styles = new Set<string>()
          const add = (name: string) => {
            const chunk = chunks.find((chunk) => chunk.fileName === name)
            if (!chunk || files.has(name)) return
            files.add(name)
            chunk.viteMetadata?.importedCss.forEach((css) => styles.add(css))
            chunk.imports.forEach(add)
          }
          chunks.filter((chunk) => chunk.isDynamicEntry && chunk.facadeModuleId && wanted.has(chunk.facadeModuleId.replaceAll('\\', '/'))).forEach((chunk) => add(chunk.fileName))
          return [
            ...[...styles].map((file) => [file, `<link rel="stylesheet" crossorigin href="${base}${file}">`]),
            ...[...files].map((file) => [file, `<link rel="modulepreload" crossorigin href="${base}${file}">`]),
          ].filter(([file]) => !template.includes(`"${base}${file}"`)).map(([, tag]) => tag)
        }

        const folder = mkdtempSync(join(tmpdir(), 'llamaterm-site-'))
        try {
          const entry = join(folder, 'server.mjs')
          writeFileSync(entry, node.output[0].code)
          const { renderAll, files }: Server = await import(pathToFileURL(entry).href)
          const template = readFileSync(join(out, 'index.html'), 'utf8')
          const write = (file: string, text: string) => {
            mkdirSync(dirname(join(out, file)), { recursive: true })
            writeFileSync(join(out, file), text)
          }
          for (const { file, name, head, body, modules } of await renderAll()) {
            const page = [
              ['<!--page-head-->', head],
              ['</head>', `${linksFor(modules, template).map((tag) => `  ${tag}\n  `).join('')}</head>`],
              ['<div id="app"></div>', `<div id="app" data-page="${name}">${body}</div>`],
            ].reduce((text, [from, to]) => {
              if (text.split(from).length !== 2) throw new Error(`index.html must contain ${from} once`)
              return text.replace(from, () => to)
            }, template)
            write(file, page)
          }
          Object.entries(files).forEach(([file, text]) => write(file, text))
        } finally {
          rmSync(folder, { recursive: true, force: true })
        }
      },
    },
  }
}
