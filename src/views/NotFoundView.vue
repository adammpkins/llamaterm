<script setup lang="ts">
import { RouterLink, useRoute } from 'vue-router'
import missing from '@/assets/lids/missing.json'
import LidsWord from '@/components/LidsWord.vue'
import { Button } from '@/components/ui/button'
import { hydrated } from '@/lib/hydrated'
import { smooth, type Word } from '@/lib/lids'

const route = useRoute()

// It nods off, once: down, up again with a start, and down for good.
const NOD = [[0.65, 0], [2.1, 0.72], [2.75, 0.3], [4.6, 1]]
function nod(seconds: number) {
  const next = NOD.findIndex(([at]) => at > seconds)
  if (next === 0) return { lids: 0, tide: 0, turn: 0 }
  if (next < 0) return { lids: 1, tide: 0, turn: 0 }
  const [[from, low], [to, high]] = [NOD[next - 1], NOD[next]]
  return { lids: low + (high - low) * smooth((seconds - from) / (to - from)), tide: 0, turn: 0 }
}
</script>

<template>
  <section class="page-sky pb-24">
    <div class="shell">
      <p class="asleep"><span class="sr-only">404</span><LidsWord :word="missing as unknown as Word" :seconds="4.6" :play="nod" /></p>
      <h1 class="mt-4">Page not found</h1>
      <p class="mt-3 break-all text-muted-foreground">There is nothing at <code v-if="hydrated">{{ route.path }}</code><template v-else>this address</template>.</p>
      <div class="mt-6 flex flex-wrap gap-3">
        <Button as-child size="lg"><RouterLink to="/">Go home</RouterLink></Button>
        <Button as-child size="lg" variant="secondary"><RouterLink to="/docs/">Read the docs</RouterLink></Button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.asleep {
  /* The 4's arm would stick out past the page's edge. */
  margin-left: 0.04em;
  padding: 0.035em 0 0.145em;
  font-size: clamp(8rem, 5rem + 14vw, 15rem);
  line-height: 0;
}
</style>
