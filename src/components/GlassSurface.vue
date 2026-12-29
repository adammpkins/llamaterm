<script setup lang="ts">
import { ref } from 'vue'
import { cn } from '@/lib/utils'

const props = defineProps<{ class?: string }>()

const light = ref<HTMLElement>()

function follow(event: PointerEvent) {
  if (event.pointerType !== 'mouse' || !light.value) return
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  light.value.style.transform = `translate(${event.clientX - box.left}px, ${event.clientY - box.top}px)`
}
</script>

<template>
  <div :class="cn('glass', props.class)" @pointermove="follow">
    <slot />
    <span class="glass-edge" aria-hidden="true"><span ref="light" /></span>
  </div>
</template>
