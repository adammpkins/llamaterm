import { onBeforeUnmount, ref } from 'vue'

export function useCopy() {
  const state = ref<'idle' | 'copied' | 'failed'>('idle')
  let timer: number | undefined

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text)
      state.value = 'copied'
    } catch {
      state.value = 'failed'
    }
    window.clearTimeout(timer)
    timer = window.setTimeout(() => (state.value = 'idle'), 2000)
  }

  onBeforeUnmount(() => window.clearTimeout(timer))
  return { state, copy }
}
