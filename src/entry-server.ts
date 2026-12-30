import { createSSRApp } from 'vue'
import { createMemoryHistory } from 'vue-router'
import { renderToString, type SSRContext } from 'vue/server-renderer'
import App from './App.vue'
import { headOf, type PageName, pages, type Tag } from './content/pages'
import { reveal } from './directives'
import { createSiteRouter } from './router'

// Runs once, in the build: build/prerender.ts writes what this returns into dist/.
export { files } from './content/plain'

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')

function html({ tag, attrs, text }: Tag) {
  const list = Object.entries(attrs ?? {}).map(([key, value]) => ` ${key}="${escape(value)}"`).join('')
  const open = `<${tag}${list} data-page-head>`
  if (tag === 'title') return `<title>${escape(text!)}</title>`
  return text === undefined ? open : `${open}${text}</${tag}>`
}

async function render(name: string, path: string, file: string, page?: PageName) {
  const router = createSiteRouter(createMemoryHistory(import.meta.env.BASE_URL))
  const app = createSSRApp(App).use(router).directive('reveal', reveal)
  await router.push(path)
  const context: SSRContext = {}
  const body = await renderToString(app, context)
  return { file, name, head: headOf(page).map(html).join('\n    '), body, modules: [...(context.modules as Set<string>)] }
}

export const renderAll = () =>
  Promise.all([
    ...Object.entries(pages).map(([name, { path }]) => render(name, path, `${path.slice(1)}index.html`, name as PageName)),
    // Served with status 404 for every address that has no file.
    render('missing', '/404', '404.html'),
  ])
