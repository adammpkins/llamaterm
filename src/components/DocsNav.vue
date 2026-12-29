<script setup lang="ts">
import { RouterLink, useRoute } from 'vue-router'
import { sections } from '@/content/docs'

const route = useRoute()
</script>

<template>
  <nav aria-label="Documentation">
    <ul class="space-y-0.5 text-sm">
      <li v-for="section in sections" :key="section.id" :class="{ 'pl-3': section.depth > 2 }">
        <RouterLink
          :to="{ path: '/docs', hash: `#${section.id}` }"
          class="block rounded-md px-2 py-1.5 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
          :class="{ 'bg-accent !text-accent-foreground': route.hash === `#${section.id}` }"
          :aria-current="route.hash === `#${section.id}` ? 'location' : undefined"
        >
          {{ section.title }}
        </RouterLink>
      </li>
    </ul>
  </nav>
</template>
