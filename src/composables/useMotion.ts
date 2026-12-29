import { useLocalStorage } from '@vueuse/core'
import { computed } from 'vue'
import { useReducedMotion } from './useReducedMotion'

const paused = useLocalStorage('lt-motion-paused', false)

/** Whether ambient motion (the hero scene and the footer waves) may run. */
export function useMotion() {
  const reduced = useReducedMotion()
  return { paused, reduced, moving: computed(() => !paused.value && !reduced.value) }
}
