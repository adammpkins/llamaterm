<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { REPO } from '@/content/site'
</script>

<template>
  <footer class="px-3 pb-3">
    <div class="glass mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm">
      <p class="text-muted-foreground">LlamaTerm 2.1.0, MIT License.</p>
      <ul class="flex flex-wrap gap-x-4 gap-y-2">
        <li><RouterLink to="/docs" class="link">Docs</RouterLink></li>
        <li><RouterLink to="/about" class="link">About</RouterLink></li>
        <li><a :href="REPO" class="link">Source</a></li>
        <li><a :href="`${REPO}/releases`" class="link">Releases</a></li>
        <li><a :href="`${REPO}/issues`" class="link">Issues</a></li>
      </ul>
    </div>
  </footer>
</template>
