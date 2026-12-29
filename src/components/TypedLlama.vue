<script setup lang="ts">
import caption from '@/assets/lids/caption.json'
import llama from '@/assets/lids/llama.json'
import { fall, rise, smooth, type Word } from '@/lib/lids'
import LidsWord, { type Stand } from './LidsWord.vue'

// Its caption is woken by one soft tide and dozes off from left to right; the
// llama has the last word: one blink.
const SECONDS = 2.7
const arrive = (seconds: number) => ({ up: 0.14 * (rise(seconds / 0.42) - 1), shown: rise(seconds / 0.42) })

function speak(seconds: number, i: number): Stand {
  const tide = (seconds - 0.25 - i * 0.035) / 1.1
  return {
    ...arrive(seconds - 0.12 - i * 0.03),
    lids: fall((seconds - 1.15 - i * 0.065) / 0.62),
    tide: 0.8 * smooth(1 - Math.abs(2 * tide - 1)),
    turn: 2 * Math.PI * smooth(tide),
  }
}

function blink(seconds: number): Stand {
  const t = (seconds - 1.9) / 0.76
  return { ...arrive(seconds), lids: t < 0.5 ? smooth(t / 0.42) : 1 - smooth((t - 0.54) / 0.46), tide: 0, turn: 0 }
}
</script>

<template>
  <div class="unamused h-32 sm:h-40" aria-hidden="true">
    <LidsWord class="typed-llama" :word="llama as unknown as Word" :seconds="SECONDS" :play="blink" />
    <LidsWord class="caption" :word="caption as unknown as Word" :seconds="SECONDS" :play="speak" />
  </div>
</template>

<style scoped>
.unamused {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.35em;
  font-size: clamp(2.125rem, 9.4vw, 2.75rem);
}

.typed-llama {
  font-size: 2em;
}
</style>
