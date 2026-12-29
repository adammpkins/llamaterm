<script setup lang="ts">
import { ExternalLink, Menu } from '@lucide/vue'
import { ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { REPO } from '@/content/site'
import DocsSearch from './DocsSearch.vue'
import Logo from './Logo.vue'

const links = [
  { to: '/', label: 'Home' },
  { to: '/docs', label: 'Docs' },
  { to: '/about', label: 'About' },
]

const route = useRoute()
const open = ref(false)
watch(() => route.fullPath, () => (open.value = false))
</script>

<template>
  <header class="sticky top-0 z-40 px-3 pt-3">
    <div class="glass glass-blur mx-auto flex max-w-6xl items-center gap-2 px-3 py-2">
      <RouterLink to="/" class="mr-auto flex min-w-0 items-center gap-2 rounded-md">
        <Logo />
        <span class="truncate font-heading text-lg font-bold">LlamaTerm</span>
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
          class="inline-flex size-10 items-center justify-center rounded-md border border-border hover:bg-accent md:hidden"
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
.nav-link {
  border-radius: var(--radius-md);
  padding: 0.5rem 0.75rem;
  font-size: 0.9375rem;
  font-weight: 500;
  color: var(--muted-foreground);
}

.nav-link:hover {
  background: var(--accent);
  color: var(--accent-foreground);
}

.nav-link.router-link-exact-active {
  color: var(--foreground);
  text-decoration: underline;
  text-underline-offset: 6px;
  text-decoration-thickness: 2px;
}
</style>
