<script setup lang="ts">
import { Pause, Play } from '@lucide/vue'
import { useMotion } from '@/composables/useMotion'

// One setting for everything that moves on its own. Stands at the bottom right
// of its positioned parent.
const { paused, reduced } = useMotion()
</script>

<template>
  <button v-if="!reduced" type="button" class="motion-switch" @click.stop="paused = !paused">
    <component :is="paused ? Play : Pause" class="size-3.5" aria-hidden="true" />
    {{ paused ? 'Play motion' : 'Pause motion' }}
  </button>
</template>

<style scoped>
.motion-switch {
  position: absolute;
  right: max(var(--gutter), (100% - var(--content)) / 2);
  margin-right: -0.5rem;
  bottom: 0.875rem;
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  border-radius: var(--radius-sm);
  padding: 0.375rem 0.5rem;
  font-size: 0.75rem;
  color: var(--muted-foreground);
}

.motion-switch:hover {
  color: var(--foreground);
  background: var(--accent);
}
</style>
