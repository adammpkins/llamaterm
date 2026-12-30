<script setup lang="ts">
import { ExternalLink, Menu } from '@lucide/vue'
import { useWindowScroll } from '@vueuse/core'
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { REPO } from '@/content/site'
import { hydrated } from '@/lib/hydrated'
import DocsSearch from './DocsSearch.vue'
import Logo from './Logo.vue'
import Wordmark from './Wordmark.vue'

const links = [
  { to: '/', label: 'Home' },
  { to: '/docs/', label: 'Docs' },
  { to: '/about/', label: 'About' },
]

const route = useRoute()
const open = ref(false)
const { y } = useWindowScroll()
const scrolled = computed(() => hydrated.value && y.value > 8)
watch(() => route.fullPath, () => (open.value = false))
</script>

<template>
  <header class="site-header" :data-scrolled="scrolled">
    <div class="shell flex h-full items-center md:gap-2">
      <RouterLink to="/" class="brand mr-auto">
        <Logo />
        <Wordmark />
      </RouterLink>

      <nav aria-label="Main" class="hidden items-center gap-1 md:flex">
        <RouterLink v-for="link in links" :key="link.to" :to="link.to" class="nav-link">{{ link.label }}</RouterLink>
        <a :href="REPO" class="nav-link inline-flex items-center gap-1">
          GitHub <ExternalLink class="size-3.5" aria-hidden="true" />
        </a>
      </nav>

      <DocsSearch />

      <Sheet v-model:open="open">
        <SheetTrigger
          class="inline-flex size-10 items-center justify-center -mr-2.5 rounded-md text-foreground md:hidden"
          aria-label="Open menu"
        >
          <Menu class="size-5" aria-hidden="true" />
        </SheetTrigger>
        <SheetContent side="right" class="w-72 max-w-[85vw] p-4">
          <SheetTitle>Menu</SheetTitle>
          <SheetDescription class="sr-only">Site navigation</SheetDescription>
          <nav aria-label="Mobile" class="flex flex-col gap-1">
            <RouterLink v-for="link in links" :key="link.to" :to="link.to" class="nav-link">{{ link.label }}</RouterLink>
            <a :href="REPO" class="nav-link">GitHub</a>
          </nav>
        </SheetContent>
      </Sheet>
    </div>
  </header>
</template>

<style>
.site-header {
  position: sticky;
  top: 0;
  z-index: 40;
  height: var(--header-height);
}

/* The narrowest phones have no room for the name at its proper size. */
@media (width < 22rem) {
  .site-header .wordmark {
    font-size: 1.3125rem;
  }
}

/* The bar has the same height all the time; the mark in it eases down. */
.site-header .brand {
  transform-origin: left center;
  transition: transform 320ms var(--ease-standard);
}

@media (min-width: 48rem) {
  .site-header[data-scrolled='true'] .brand {
    transform: scale(var(--mark-bar));
  }
}

@media (prefers-reduced-motion: reduce) {
  .site-header .brand {
    transition: none;
  }
}

/* Nothing at the top of the page; a frosted bar from edge to edge once scrolled. */
.site-header::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  border-bottom: 1px solid var(--glass-line);
  background: var(--glass-bg);
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));
  backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));
  opacity: 0;
  transition: opacity var(--duration-base) var(--ease-standard);
}

.site-header[data-scrolled='true']::before {
  opacity: 1;
}

.nav-link {
  position: relative;
  border-radius: var(--radius-md);
  padding: 0.5rem 0.75rem;
  font-size: 0.9375rem;
  font-weight: 500;
  color: var(--muted-foreground);
  transition: color var(--duration-fast) var(--ease-standard);
}

.nav-link:hover,
.nav-link.router-link-exact-active {
  color: var(--foreground);
}

/* The page you are on: a small light under its name. */
.nav-link.router-link-exact-active::after {
  content: '';
  position: absolute;
  bottom: 0.125rem;
  left: calc(50% - 2px);
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--dusk-pink);
}

[role='dialog'] .nav-link.router-link-exact-active::after {
  bottom: calc(50% - 2px);
  left: 0;
}
</style>
