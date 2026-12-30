import { useLocalStorage } from '@vueuse/core'
import { computed, watchEffect } from 'vue'
import { useReducedMotion } from './useReducedMotion'

const paused = useLocalStorage('lt-motion-paused', false)
// Style sheets and reveals stop for it too.
if (!import.meta.env.SSR) watchEffect(() => document.documentElement.toggleAttribute('data-motion-paused', paused.value))

/** Whether things may move on their own. Answers to a press or a pointer always do. */
export function useMotion() {
  const reduced = useReducedMotion()
  return { paused, reduced, moving: computed(() => !paused.value && !reduced.value) }
}
