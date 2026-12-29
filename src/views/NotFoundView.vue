<script setup lang="ts">
import { RouterLink, useRoute } from 'vue-router'
import GlassSurface from '@/components/GlassSurface.vue'
import { Button } from '@/components/ui/button'

const route = useRoute()
</script>

<template>
  <GlassSurface as="section" class="mx-auto max-w-xl p-6 text-center sm:p-10">
    <p class="font-mono text-muted-foreground">404</p>
    <h1 class="mt-2 text-3xl sm:text-4xl">Page not found</h1>
    <p class="mt-3 break-all text-muted-foreground">There is nothing at <code>{{ route.path }}</code>.</p>
    <div class="mt-6 flex flex-wrap justify-center gap-3">
      <Button as-child size="lg"><RouterLink to="/">Go home</RouterLink></Button>
      <Button as-child size="lg" variant="secondary"><RouterLink to="/docs">Read the docs</RouterLink></Button>
    </div>
  </GlassSurface>
</template>
