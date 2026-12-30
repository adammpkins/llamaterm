<script setup lang="ts">
import { computed } from 'vue'

// In a proportional font "lt" reads as "It", so the command and anything named
// after it is always set in the code font.
const COMMAND =
  /(\blt(?:\.exe|\.zip|[\\/]bin)?\b(?: (?:ask|cmd|quick|copy|chat|agent|do|plan|undo|stats|explain|fix|role|session|rag|mcp|complete|widget|config|history|version|completion|setup|doctor|models|swarm|bg|ci|ritual|git-hook|memory|pack|listen|acp|export)\b)?)/

const props = defineProps<{ text: string }>()
// split() with a capture group puts the matches at the odd positions.
const parts = computed(() => props.text.split(COMMAND))
</script>

<template>
  <template v-for="(part, i) in parts" :key="i"
    ><code v-if="i % 2" class="whitespace-nowrap">{{ part }}</code
    ><template v-else>{{ part }}</template></template
  >
</template>
