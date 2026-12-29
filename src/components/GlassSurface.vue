<script setup lang="ts">
import { ref } from 'vue'
import { cn } from '@/lib/utils'

const props = withDefaults(
  defineProps<{ as?: string; blur?: boolean; class?: string }>(),
  { as: 'div', blur: false, class: '' },
)

const light = ref<HTMLElement>()

function follow(event: PointerEvent) {
  if (event.pointerType !== 'mouse' || !light.value) return
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  light.value.style.transform = `translate(${event.clientX - box.left}px, ${event.clientY - box.top}px)`
}
</script>

<template>
  <component :is="props.as" :class="cn('glass', props.blur && 'glass-blur', props.class)" @pointermove="follow">
    <slot />
    <span class="glass-edge" aria-hidden="true"><span ref="light" /></span>
  </component>
</template>
