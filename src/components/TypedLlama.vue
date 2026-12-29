<script setup lang="ts">
import { splitLetters } from '@/lib/heavy-lids'

// The font draws ":llama:" as the logo's llama. Its caption is woken by one soft
// tide and dozes off from left to right; the llama has the last word: one blink.
const caption = splitLetters('not amused')
</script>

<template>
  <div class="unamused h-32 sm:h-40" aria-hidden="true">
    <span class="typed-llama">:llama:</span>
    <span class="caption"><span v-for="(letter, i) in caption" :key="i" :class="{ alt: letter.alt }" :style="{ '--i': i, '--phase': letter.phase, marginLeft: `${letter.gap}em` }">{{ letter.text }}</span></span>
  </div>
</template>

<style>
@property --lids {
  syntax: '<number>';
  inherits: false;
  initial-value: 100;
}

@property --tide {
  syntax: '<number>';
  inherits: false;
  initial-value: 0;
}

@property --turn {
  syntax: '<number>';
  inherits: false;
  initial-value: 0;
}
</style>

<style scoped>
.unamused {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.35em;
  font-family: 'Heavy Lids Dusk';
  font-size: clamp(2.125rem, 9.4vw, 2.75rem);
  line-height: 1;
  white-space: pre;
}

.typed-llama {
  font-size: 2em;
  font-variation-settings: 'LIDS' 0;
  animation:
    arrive 420ms var(--ease-rise) backwards,
    blink 760ms 1900ms ease-in-out;
}

.caption > span {
  display: inline-block;
  font-variation-settings:
    'FLCE' 65,
    'LIDS' var(--lids),
    'TIDE' calc(var(--tide) * cos(var(--phase) - var(--turn))),
    'SWEL' calc(var(--tide) * sin(var(--phase) - var(--turn)));
  animation:
    arrive 420ms calc(120ms + var(--i) * 30ms) var(--ease-rise) backwards,
    tide 1100ms calc(250ms + var(--i) * 35ms) ease-in-out,
    doze 620ms calc(1150ms + var(--i) * 65ms) cubic-bezier(0.5, 0, 0.3, 1) backwards;
}

/* The second drawing of a letter. */
.caption > .alt {
  font-feature-settings: 'ss02';
}

@keyframes arrive {
  from {
    opacity: 0;
    transform: translateY(0.14em);
  }
}

@keyframes tide {
  50% {
    --tide: 80;
  }
  to {
    --turn: 6.283;
  }
}

@keyframes doze {
  from {
    --lids: 0;
  }
}

@keyframes blink {
  42%,
  54% {
    font-variation-settings: 'LIDS' 100;
  }
}

@media (prefers-reduced-motion: reduce) {
  .typed-llama,
  .caption > span {
    animation: none;
  }
}
</style>
