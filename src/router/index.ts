import { nextTick } from 'vue'
import { createRouter, type RouterHistory } from 'vue-router'
import { pages } from '@/content/pages'

export function createSiteRouter(history: RouterHistory) {
  const router = createRouter({
    history,
    routes: [
      { path: pages.home.path, name: 'home', component: () => import('@/views/HomeView.vue') },
      { path: pages.docs.path, name: 'docs', component: () => import('@/views/DocsView.vue') },
      { path: pages.about.path, name: 'about', component: () => import('@/views/AboutView.vue') },
      { path: '/:pathMatch(.*)*', name: 'missing', component: () => import('@/views/NotFoundView.vue') },
    ],
    scrollBehavior(to, from, saved) {
      if (saved) return saved
      // Clear the sticky header above the target heading.
      if (to.hash) return { el: to.hash, top: 84 }
      // The page can be read before the script is there: stay where the reader is.
      if (!from.matched.length) return false
      return { top: 0 }
    },
  })

  router.afterEach((to, from) => {
    // Move focus on real page changes, never on the first load.
    if (from.matched.length && to.path !== from.path && !to.hash) {
      nextTick(() => document.getElementById('main')?.focus({ preventScroll: true }))
    }
  })
  return router
}
