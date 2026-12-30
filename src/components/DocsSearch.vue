<script setup lang="ts">
import { Search } from '@lucide/vue'
import { useEventListener } from '@vueuse/core'
import { ListboxContent, ListboxFilter, ListboxItem, ListboxRoot } from 'reka-ui'
import { type Component, computed, nextTick, ref, shallowRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { useMotion } from '@/composables/useMotion'
import { hydrated } from '@/lib/hydrated'
import CommandText from './CommandText.vue'

const router = useRouter()
const { moving } = useMotion()
const open = ref(false)
const query = ref('')
const trigger = ref<HTMLButtonElement>()
const origin = ref({ '--from-x': '0px', '--from-y': '0px' })
// ":llama:" shows a llama instead of results, once it has arrived.
const TypedLlama = shallowRef<Component>()
const failed = ref(false)
const typedLlama = computed(() => !failed.value && query.value.trim().toLowerCase() === ':llama:')
const results = computed(() => (typedLlama.value || !docs.value ? [] : docs.value.search(query.value)))
const frame = ref<HTMLElement>()
// The text of the docs, fetched when somebody is about to search.
const docs = shallowRef<typeof import('@/content/docs')>()
const unavailable = ref(false)
async function fetchDocs() {
  if (docs.value) return
  try {
    docs.value = await import('@/content/docs')
    unavailable.value = false
  } catch {
    unavailable.value = true
  }
}
let returnTo: HTMLElement | null = null
let navigated = false

const shortcut = computed(() => (hydrated.value && /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘K' : 'Ctrl K'))

function show() {
  fetchDocs()
  const box = trigger.value!.getBoundingClientRect()
  origin.value = {
    '--from-x': `${box.left + box.width / 2 - window.innerWidth / 2}px`,
    '--from-y': `${box.top + box.height / 2 - window.innerHeight / 2}px`,
  }
  returnTo = document.activeElement as HTMLElement | null
  navigated = false
  open.value = true
}

useEventListener('keydown', (event: KeyboardEvent) => {
  // The first half of the shortcut.
  if (event.key === 'Control' || event.key === 'Meta') fetchDocs()
  if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey)) return
  event.preventDefault()
  if (open.value) open.value = false
  else show()
})

watch(open, (value) => {
  if (!value) query.value = ''
})

let fetching = false
async function fetchLlama() {
  if (fetching) return
  fetching = true
  try {
    TypedLlama.value = (await import('./TypedLlama.vue')).default
  } catch {
    failed.value = true
  }
}

// The first ":" is hint enough to fetch it, so no other letters flash.
watch(query, (text) => text.trimStart().startsWith(':') && fetchLlama())

// The panel grows or shrinks to the llama's size; back to results it is instant.
watch(typedLlama, async (typed) => {
  const panel = document.querySelector<HTMLElement>('.search-dialog')
  if (!typed || !panel || !moving.value) return
  const before = panel.offsetHeight
  await nextTick()
  const height = frame.value!.offsetHeight
  const from = Math.max(0, height + before - panel.offsetHeight)
  frame.value!.animate({ height: [`${from}px`, `${height}px`] }, { duration: 320, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' })
})

function go(id: string) {
  navigated = true
  open.value = false
  router.push({ path: '/docs/', hash: `#${id}` })
}

function restoreFocus(event: Event) {
  event.preventDefault()
  // After picking a result the docs page moves focus to the heading instead.
  if (!navigated) returnTo?.focus()
}
</script>

<template>
  <button
    ref="trigger"
    type="button"
    class="inline-flex h-10 min-w-10 items-center justify-center gap-2 rounded-md px-2 text-sm text-muted-foreground hover:text-foreground md:-mr-2"
    :aria-label="`Search the docs, ${shortcut}`"
    aria-keyshortcuts="Control+K Meta+K"
    @pointerenter="fetchDocs"
    @focus="fetchDocs"
    @click="show"
  >
    <Search class="size-4" aria-hidden="true" />
    <kbd class="hidden text-[0.6875rem] lg:inline" aria-hidden="true">{{ shortcut }}</kbd>
  </button>

  <Dialog v-model:open="open">
    <DialogContent
      class="search-dialog top-[12vh] translate-y-0 gap-3 p-3 sm:max-w-xl"
      :style="origin"
      :show-close-button="false"
      @close-auto-focus="restoreFocus"
    >
      <DialogTitle class="sr-only">Search the docs</DialogTitle>
      <DialogDescription class="sr-only">Type to filter, use the arrow keys and press Enter.</DialogDescription>
      <ListboxRoot highlight-on-hover class="min-w-0">
        <ListboxFilter
          v-model="query"
          auto-focus
          aria-label="Search the docs"
          placeholder="Search the docs"
          class="w-full rounded-md border border-input bg-background px-3 py-2.5 text-base"
        />
        <ListboxContent class="mt-2 max-h-[55dvh] overflow-y-auto" aria-label="Results">
          <ListboxItem
            v-for="result in results"
            :key="result.id"
            :value="result.id"
            class="cursor-pointer rounded-md px-3 py-2 data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground"
            @select.prevent="go(result.id)"
          >
            <span class="block font-medium"><CommandText :text="result.title" /></span>
            <span class="block truncate text-sm text-muted-foreground"><CommandText :text="result.snippet" /></span>
          </ListboxItem>
        </ListboxContent>
        <div v-if="typedLlama" ref="frame" class="h-32 overflow-hidden sm:h-40"><component :is="TypedLlama" v-if="TypedLlama" /></div>
        <p v-else-if="unavailable || (docs && !results.length)" class="px-3 py-4 text-sm text-muted-foreground" role="status">
          {{ unavailable ? 'The search could not be loaded.' : `Nothing matches “${query}”.` }}
        </p>
        <span class="sr-only" aria-live="polite">{{ typedLlama ? 'A llama. It is not amused.' : '' }}</span>
      </ListboxRoot>
    </DialogContent>
  </Dialog>
</template>
