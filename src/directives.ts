import type { Directive } from 'vue'
import { cssTime } from './lib/cssTime'

// A reveal for sections that start below the fold. Nothing is ever hidden in
// CSS, so content shows even if this never runs.
const observers = new WeakMap<Element, IntersectionObserver>()

export const reveal: Directive<HTMLElement> = {
  mounted(el) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (el.getBoundingClientRect().top < window.innerHeight) return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      if (document.documentElement.hasAttribute('data-motion-paused')) return
      el.animate(
        [
          { opacity: 0, transform: 'translateY(8px)' },
          { opacity: 1, transform: 'none' },
        ],
        {
          duration: cssTime(el, '--duration-reveal', 300),
          easing: getComputedStyle(el).getPropertyValue('--ease-standard') || 'ease-out',
        },
      )
    })
    observer.observe(el)
    observers.set(el, observer)
  },
  unmounted(el) {
    observers.get(el)?.disconnect()
  },
}
