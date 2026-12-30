<script setup lang="ts">
import { TabsContent, TabsIndicator, TabsList, TabsRoot, TabsTrigger } from 'reka-ui'
import { onMounted, reactive, ref } from 'vue'
import { installs, RELEASES, type Install, type Os } from '@/content/install'
import { hydrated } from '@/lib/hydrated'
import CommandText from './CommandText.vue'
import CopyButton from './CopyButton.vue'

// Written into <html> by index.html; until this component runs, the style below uses it.
const detect = () => (document.documentElement.dataset.os ?? 'windows') as Os

const os = ref<Os>(hydrated.value ? detect() : 'windows')
onMounted(() => (os.value = detect()))
const arch = reactive(Object.fromEntries(installs.map((item) => [item.os, item.arches[0].id])) as Record<Os, string>)

const command = (item: Install) => item.arches.find((option) => option.id === arch[item.os])!.command
// Lets a long URL wrap after a path part, never inside a word.
const pieces = (text: string) => text.split(/(?<=[^/]\/)(?!\/)|(?<=_)/)
</script>

<template>
  <TabsRoot v-model="os" class="min-w-0" :data-waiting="hydrated ? undefined : ''">
    <TabsList class="relative flex gap-1" aria-label="Install command by operating system">
      <TabsTrigger
        v-for="item in installs"
        :key="item.os"
        :value="item.os"
        :data-for="item.os"
        class="rounded-t-md px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground data-[state=active]:text-foreground"
      >
        {{ item.label }}
      </TabsTrigger>
      <TabsIndicator class="tab-indicator absolute bottom-0 left-0 h-0.5 bg-primary" />
    </TabsList>

    <!-- Every panel shares one grid cell, so switching never shifts the page. -->
    <div class="grid grid-cols-1">
      <TabsContent
        v-for="item in installs"
        :key="item.os"
        :value="item.os"
        :data-for="item.os"
        force-mount
        class="col-start-1 row-start-1 flex min-w-0 flex-col data-[state=inactive]:invisible"
      >
        <div class="flex min-w-0 flex-1 flex-col rounded-lg border border-border" style="background: var(--terminal-bg)">
          <div class="flex items-center justify-between gap-2 border-b border-border p-1.5">
            <div class="flex flex-wrap gap-1" role="group" :aria-label="`${item.label} processor`">
              <button
                v-for="option in item.arches"
                :key="option.id"
                type="button"
                class="rounded-md px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground aria-pressed:bg-accent aria-pressed:text-accent-foreground"
                :aria-pressed="arch[item.os] === option.id"
                @click="arch[item.os] = option.id"
              >
                {{ option.label }}
              </button>
            </div>
            <CopyButton :text="command(item)" :label="`Copy ${item.label} install command`" />
          </div>
          <pre
            tabindex="0"
            role="region"
            :aria-label="`${item.label} install command`"
            class="command min-w-0 flex-1 overflow-x-auto p-3 text-[0.8125rem] leading-6"
          ><code><template v-for="(piece, i) in pieces(command(item))" :key="i">{{ piece }}<wbr /></template></code></pre>
          <p class="border-t border-border px-3 py-2 text-[0.8125rem] leading-5 text-muted-foreground">
            <CommandText :text="item.note" />{{ ' ' }}
            <a class="link" :href="RELEASES">All downloads</a>
          </p>
        </div>
      </TabsContent>
    </div>
  </TabsRoot>
</template>

<style scoped>
/* Hidden panels keep their size, so the box is as tall as the tallest one. */
[role='tabpanel'] {
  display: flex !important;
}

.command {
  color: var(--terminal-fg);
  white-space: pre-wrap;
  overflow-wrap: normal;
}

.tab-indicator {
  width: var(--reka-tabs-indicator-size);
  transform: translateX(var(--reka-tabs-indicator-position));
  transition: transform var(--duration-base) var(--ease-standard);
}

/* The file shows Windows; on another system its own tab, before the script is there. */
:global(html[data-os] [data-waiting] [role='tab']) {
  color: var(--muted-foreground);
}

:global(html[data-os] [data-waiting] [role='tabpanel']) {
  visibility: hidden;
}

:global(html[data-os='macos'] [data-waiting] [role='tab'][data-for='macos']),
:global(html[data-os='linux'] [data-waiting] [role='tab'][data-for='linux']) {
  color: var(--foreground);
}

:global(html[data-os='macos'] [data-waiting] [role='tabpanel'][data-for='macos']),
:global(html[data-os='linux'] [data-waiting] [role='tabpanel'][data-for='linux']) {
  visibility: visible;
}

/* Without a script the tabs cannot be switched: every system's command, one below the other. */
@media (scripting: none) {
  [role='tabpanel'] {
    grid-row: auto;
    margin-bottom: 0.75rem;
    visibility: visible;
  }
}
</style>
