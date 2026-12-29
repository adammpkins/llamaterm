<script setup lang="ts">
import { Check, Copy, X } from '@lucide/vue'
import { useCopy } from '@/composables/useCopy'

const props = defineProps<{ text: string; label: string }>()
const { state, copy } = useCopy()
</script>

<template>
  <button
    type="button"
    class="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-secondary text-secondary-foreground hover:bg-accent"
    :aria-label="props.label"
    :data-state="state"
    @click="copy(props.text)"
  >
    <span class="relative block size-4" aria-hidden="true">
      <Transition name="swap">
        <Check v-if="state === 'copied'" class="absolute inset-0 size-4" />
        <X v-else-if="state === 'failed'" class="absolute inset-0 size-4" />
        <Copy v-else class="absolute inset-0 size-4" />
      </Transition>
    </span>
    <span class="sr-only" role="status">{{
      state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy failed, select the text instead' : ''
    }}</span>
  </button>
</template>

<style scoped>
.swap-enter-active,
.swap-leave-active {
  transition:
    opacity var(--duration-fast) var(--ease-standard),
    transform var(--duration-fast) var(--ease-standard);
}

.swap-enter-from,
.swap-leave-to {
  opacity: 0;
  transform: scale(0.5);
}
</style>
