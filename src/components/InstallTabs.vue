<script setup lang="ts">
import { TabsContent, TabsIndicator, TabsList, TabsRoot, TabsTrigger } from 'reka-ui'
import { ref } from 'vue'
import { installs, RELEASES, type Os } from '@/content/install'
import CopyButton from './CopyButton.vue'

function detect(): Os {
  const agent = navigator.userAgent
  if (/Windows/i.test(agent)) return 'windows'
  if (/Mac OS|Macintosh/i.test(agent)) return 'macos'
  return 'linux'
}

const os = ref<Os>(detect())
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
    <div class="grid">
      <TabsContent
        v-for="item in installs"
        :key="item.os"
        :value="item.os"
        force-mount
        class="col-start-1 row-start-1 flex min-w-0 flex-col data-[state=inactive]:invisible"
      >
        <div
          class="flex min-w-0 flex-1 items-start gap-2 rounded-lg border border-border p-2"
          style="background: var(--terminal-bg)"
        >
          <pre
            tabindex="0"
            role="region"
            :aria-label="`${item.label} install command`"
            class="min-w-0 flex-1 whitespace-pre-wrap break-all px-2 py-1.5 text-[0.8125rem] leading-6"
            style="color: var(--terminal-fg)"
          ><code>{{ item.command }}</code></pre>
          <CopyButton :text="item.command" :label="`Copy ${item.label} install command`" />
        </div>
        <p class="mt-2 text-sm text-muted-foreground">
          {{ item.note }}
          <a class="link" :href="RELEASES">All downloads</a>
        </p>
      </TabsContent>
    </div>
  </TabsRoot>
</template>

<style scoped>
/* Hidden panels keep their size, so the box is as tall as the tallest one. */
[role='tabpanel'] {
  display: flex !important;
}

.tab-indicator {
  width: var(--reka-tabs-indicator-size);
  transform: translateX(var(--reka-tabs-indicator-position));
  transition: transform var(--duration-base) var(--ease-standard);
}
</style>
