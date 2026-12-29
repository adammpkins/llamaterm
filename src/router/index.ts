import { nextTick } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', component: HomeView, meta: { title: 'AI assistant in your terminal' } },
    { path: '/docs', component: () => import('@/views/DocsView.vue'), meta: { title: 'Docs' } },
    { path: '/about', component: () => import('@/views/AboutView.vue'), meta: { title: 'About' } },
    { path: '/:pathMatch(.*)*', component: () => import('@/views/NotFoundView.vue'), meta: { title: 'Page not found' } },
  ],
  scrollBehavior(to, _from, saved) {
    if (saved) return saved
    // Clear the sticky header above the target heading.
    if (to.hash) return { el: to.hash, top: 84 }
    return { top: 0 }
  },
})

router.afterEach((to, from) => {
  document.title = `${String(to.meta.title)} · LlamaTerm`
  // Move focus on real page changes, never on the first load.
  if (from.matched.length && to.path !== from.path && !to.hash) {
    nextTick(() => document.getElementById('main')?.focus({ preventScroll: true }))
  }
})

export default router
