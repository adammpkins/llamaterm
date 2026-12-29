<script setup lang="ts">
import { Link2, List } from '@lucide/vue'
import { nextTick, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import CodeBlock from '@/components/CodeBlock.vue'
import DocsNav from '@/components/DocsNav.vue'
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { sections } from '@/content/docs'
import { VERSION } from '@/content/site'

const route = useRoute()
const open = ref(false)

async function focusHeading() {
  open.value = false
  if (!route.hash) return
  await nextTick()
  // Wait for a closing menu or search dialog to give focus up first.
  window.setTimeout(() => {
    const heading = document.getElementById(route.hash.slice(1))
    heading?.focus({ preventScroll: true })
    heading?.scrollIntoView()
  }, 250)
}

function keepHeadingFocus(event: Event) {
  if (route.hash) event.preventDefault()
}

onMounted(focusHeading)
watch(() => route.hash, focusHeading)
</script>

<template>
  <div class="page-sky pb-16">
    <div class="shell grid grid-cols-1 gap-x-16 gap-y-6 lg:grid-cols-[14rem_minmax(0,46rem)]">
      <div class="contents-rail">
        <DocsNav />
      </div>

      <Sheet v-model:open="open">
        <SheetTrigger class="inline-flex w-fit items-center gap-2 rounded-md bg-secondary px-4 py-2 text-sm font-medium lg:hidden">
          <List class="size-4" aria-hidden="true" /> Contents
        </SheetTrigger>
        <SheetContent side="left" class="w-72 max-w-[85vw] overflow-y-auto p-4" @close-auto-focus="keepHeadingFocus">
          <SheetTitle>Contents</SheetTitle>
          <SheetDescription class="sr-only">Sections of the documentation</SheetDescription>
          <DocsNav />
        </SheetContent>
      </Sheet>

      <article class="prose-lt min-w-0">
        <h1>Documentation</h1>
        <p class="text-muted-foreground">For LlamaTerm {{ VERSION }}.</p>
        <section v-for="section in sections" :key="section.id" :aria-labelledby="section.id">
          <component
            :is="`h${section.depth}`"
            :id="section.id"
            tabindex="-1"
            :class="section.depth === 2 ? 'mt-14 border-b border-border pb-2' : 'mt-9'"
          >
            {{ section.title }}
            <RouterLink
              :to="{ hash: `#${section.id}` }"
              class="ml-1 inline-flex size-7 items-center justify-center rounded-md align-middle !text-muted-foreground"
              :aria-label="`Link to ${section.title}`"
            >
              <Link2 class="size-4" aria-hidden="true" />
            </RouterLink>
          </component>
          <template v-for="(block, i) in section.blocks" :key="i">
            <CodeBlock v-if="block.kind === 'code'" :code="block.code" :lang="block.lang" :label="`${section.title} sample ${i + 1}`" />
            <div v-else v-html="block.html" />
          </template>
        </section>
      </article>
    </div>
  </div>
</template>

<style scoped>
.contents-rail {
  display: none;
}

/* Stays beside the text and scrolls on its own. Its labels, not their hover
   area, line up with the page's left edge. */
@media (min-width: 64rem) {
  .contents-rail {
    display: block;
    position: sticky;
    top: calc(var(--header-height) + 1.5rem);
    align-self: start;
    max-height: calc(100dvh - var(--header-height) - 3rem);
    margin-left: -0.5rem;
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: var(--border) transparent;
  }
}
</style>
