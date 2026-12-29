<script setup lang="ts">
import { RouterView } from 'vue-router'
import SceneBackground from './components/SceneBackground.vue'
import SiteFooter from './components/SiteFooter.vue'
import SiteHeader from './components/SiteHeader.vue'

const focusMain = () => document.getElementById('main')?.focus()
</script>

<template>
  <SceneBackground />
  <div class="flex min-h-dvh flex-col">
    <a
      href="#main"
      class="sr-only rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50"
      @click.prevent="focusMain"
    >
      Skip to content
    </a>
    <SiteHeader />
    <main id="main" tabindex="-1" class="mx-auto w-full max-w-6xl flex-1 px-3 py-6 outline-none sm:py-10">
      <RouterView />
    </main>
    <SiteFooter />
  </div>
</template>
