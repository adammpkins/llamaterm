<template>
  <!-- The product name beside the logo. The only place it is set, so a drawn version is a one-file swap. -->
  <span class="wordmark">LlamaTerm</span>
</template>

<style scoped>
.wordmark {
  font-family: var(--font-display);
  /* Below 26 px the curls on the feet close up. */
  font-size: calc(var(--mark, var(--mark-header)) * 0.625);
  font-weight: var(--heading-weight);
  font-synthesis: none;
  letter-spacing: var(--heading-tracking);
  line-height: 1;
  white-space: nowrap;
}
</style>
