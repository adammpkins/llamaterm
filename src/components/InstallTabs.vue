<script setup lang="ts">
import { TabsContent, TabsIndicator, TabsList, TabsRoot, TabsTrigger } from 'reka-ui'
import { reactive, ref } from 'vue'
import { installs, RELEASES, type Install, type Os } from '@/content/install'
import CommandText from './CommandText.vue'
import CopyButton from './CopyButton.vue'

function detect(): Os {
  const agent = navigator.userAgent
  if (/Windows/i.test(agent)) return 'windows'
  if (/Mac OS|Macintosh/i.test(agent)) return 'macos'
  return 'linux'
}

const os = ref<Os>(detect())
const arch = reactive(Object.fromEntries(installs.map((item) => [item.os, item.arches[0].id])) as Record<Os, string>)

const command = (item: Install) => item.arches.find((option) => option.id === arch[item.os])!.command
// Lets a long URL wrap after a path part, never inside a word.
const pieces = (text: string) => text.split(/(?<=[^/]\/)(?!\/)|(?<=_)/)
</script>

<template>
  <TabsRoot v-model="os" class="min-w-0">
    <TabsList class="relative flex gap-1" aria-label="Install command by operating system">
      <TabsTrigger
        v-for="item in installs"
        :key="item.os"
        :value="item.os"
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
</style>
