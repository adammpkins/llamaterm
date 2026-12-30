<script setup lang="ts">
import { useMotion } from '@/composables/useMotion'
import { hydrated } from '@/lib/hydrated'

// One setting for everything that moves on its own. Its look comes from where it stands.
const { paused, reduced } = useMotion()
</script>

<template>
  <button v-if="!(hydrated && reduced)" type="button" @click.stop="paused = !paused">{{ hydrated && paused ? 'Play motion' : 'Pause motion' }}</button>
</template>
