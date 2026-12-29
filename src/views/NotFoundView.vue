<script setup lang="ts">
import { RouterLink, useRoute } from 'vue-router'
import { Button } from '@/components/ui/button'

const route = useRoute()
</script>

<template>
  <section class="page-sky pb-24">
    <div class="shell">
      <p class="asleep">404</p>
      <h1 class="mt-4">Page not found</h1>
      <p class="mt-3 break-all text-muted-foreground">There is nothing at <code>{{ route.path }}</code>.</p>
      <div class="mt-6 flex flex-wrap gap-3">
        <Button as-child size="lg"><RouterLink to="/">Go home</RouterLink></Button>
        <Button as-child size="lg" variant="secondary"><RouterLink to="/docs">Read the docs</RouterLink></Button>
      </div>
    </div>
  </section>
</template>

<style>
@import '../styles/heavy-lids.css';
</style>

<style scoped>
/* It nods off, once. */
.asleep {
  /* The 4's arm would stick out past the page's edge. */
  margin-left: 0.04em;
  font-family: 'Heavy Lids Dusk', var(--font-display);
  font-size: clamp(8rem, 5rem + 14vw, 15rem);
  line-height: 0.95;
  color: var(--dusk-orchid);
  font-variation-settings: 'FLCE' 100, 'LIDS' 100;
  animation: nod-off 4.6s ease-in-out;
}

@keyframes nod-off {
  0%,
  14% {
    font-variation-settings: 'FLCE' 100, 'LIDS' 0;
  }
  46% {
    font-variation-settings: 'FLCE' 100, 'LIDS' 72;
  }
  60% {
    font-variation-settings: 'FLCE' 100, 'LIDS' 30;
  }
}

@media (prefers-reduced-motion: reduce) {
  .asleep {
    animation: none;
  }
}
</style>
