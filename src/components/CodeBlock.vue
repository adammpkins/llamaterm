<script setup lang="ts">
import CopyButton from './CopyButton.vue'

const props = defineProps<{ code: string; lang?: string; label?: string; wrap?: boolean }>()
</script>

<template>
  <div class="my-3 flex min-w-0 items-start gap-2 rounded-lg border border-border p-2" style="background: var(--terminal-bg)">
    <pre
      tabindex="0"
      role="region"
      :aria-label="props.label ?? `${props.lang || 'code'} sample`"
      class="min-w-0 flex-1 overflow-x-auto px-2 py-1.5 text-[0.8125rem] leading-6"
      :class="{ 'whitespace-pre-wrap break-words': props.wrap }"
      style="color: var(--terminal-fg)"
    ><code>{{ props.code }}</code></pre>
    <CopyButton :text="props.code" :label="`Copy ${props.label ?? 'code'}`" />
  </div>
</template>
