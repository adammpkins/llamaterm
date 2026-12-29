<script setup lang="ts">
// The only place the logo image is referenced, so a new drawing is a one-file swap.
import mark from '@/assets/llama-md.png'

const props = withDefaults(defineProps<{ size?: number }>(), { size: 36 })
</script>

<template>
  <img :src="mark" alt="" :width="props.size" :height="props.size" class="shrink-0" />
</template>
