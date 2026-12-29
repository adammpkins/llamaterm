<script setup lang="ts">
import { Link2, List } from '@lucide/vue'
import { nextTick, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import CodeBlock from '@/components/CodeBlock.vue'
import DocsNav from '@/components/DocsNav.vue'
import GlassSurface from '@/components/GlassSurface.vue'
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { sections } from '@/content/docs'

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
  <div class="grid grid-cols-1 gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]">
    <GlassSurface class="hidden self-start p-3 lg:sticky lg:top-24 lg:block">
      <div class="max-h-[calc(100dvh-8.5rem)] overflow-y-auto">
        <DocsNav />
      </div>
    </GlassSurface>

    <Sheet v-model:open="open">
      <SheetTrigger class="glass inline-flex w-fit items-center gap-2 px-4 py-2 text-sm font-medium lg:hidden">
        <List class="size-4" aria-hidden="true" /> Contents
      </SheetTrigger>
      <SheetContent side="left" class="w-72 max-w-[85vw] overflow-y-auto p-4" @close-auto-focus="keepHeadingFocus">
        <SheetTitle>Contents</SheetTitle>
        <SheetDescription class="sr-only">Sections of the documentation</SheetDescription>
        <DocsNav />
      </SheetContent>
    </Sheet>

    <GlassSurface as="article" class="prose-lt min-w-0 p-5 sm:p-8">
      <h1 class="text-3xl sm:text-4xl">Documentation</h1>
      <p class="text-muted-foreground">For LlamaTerm 2.1.0.</p>
      <section v-for="section in sections" :key="section.id" :aria-labelledby="section.id">
        <component
          :is="`h${section.depth}`"
          :id="section.id"
          tabindex="-1"
          :class="section.depth === 2 ? 'mt-10 border-b border-border pb-2 text-2xl' : 'mt-7 text-xl'"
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
    </GlassSurface>
  </div>
</template>
