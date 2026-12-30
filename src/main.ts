import { createApp, createSSRApp } from 'vue'
import { createWebHistory } from 'vue-router'
import App from './App.vue'
import { isPage } from './content/pages'
import { reveal } from './directives'
import { showHead } from './head'
import { hydrated } from './lib/hydrated'
import { createSiteRouter } from './router'
import './composables/useMotion'
import './styles/main.css'

// GitHub Pages also answers to the file's own name.
if (location.pathname.endsWith('/index.html')) {
  history.replaceState(history.state, '', location.pathname.slice(0, -'index.html'.length) + location.search + location.hash)
}

const router = createSiteRouter(createWebHistory(import.meta.env.BASE_URL))
const root = document.getElementById('app')!
// The build has written the page into the file; the development server has not.
const written = root.dataset.page === router.resolve(router.options.history.location).name

router.afterEach((to, from) => {
  if (!from.matched.length && written) return
  if (to.name !== from.name) showHead(isPage(to.name) ? to.name : undefined)
})

const app = (written ? createSSRApp : createApp)(App).use(router).directive('reveal', reveal)
router.isReady().then(() => {
  app.mount(root)
  hydrated.value = true
})
