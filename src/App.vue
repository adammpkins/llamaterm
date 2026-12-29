<script setup lang="ts">
import { RouterView } from 'vue-router'
import SiteFooter from './components/SiteFooter.vue'
import SiteHeader from './components/SiteHeader.vue'

const focusMain = () => document.getElementById('main')?.focus()
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <a
      href="#main"
      class="sr-only rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50"
      @click.prevent="focusMain"
    >
      Skip to content
    </a>
    <SiteHeader />
    <main id="main" tabindex="-1" class="-mt-(--header-height) flex-1 outline-none">
      <RouterView />
    </main>
    <SiteFooter />
  </div>
</template>
