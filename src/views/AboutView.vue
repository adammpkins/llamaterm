<script setup lang="ts">
import { RouterLink } from 'vue-router'
import AsciiLlama from '@/components/AsciiLlama.vue'
import GlassSurface from '@/components/GlassSurface.vue'
import { REPO } from '@/content/site'
</script>

<template>
  <div class="mx-auto max-w-3xl space-y-4">
    <GlassSurface as="section" blur class="prose-lt p-5 sm:p-8">
      <h1 class="text-3xl sm:text-4xl">About LlamaTerm</h1>
      <p>
        LlamaTerm is an AI assistant for the terminal. Its command is <code>lt</code>: ask a question, pipe in an error,
        get a shell command, or hand a task to an agent that can work with your files.
      </p>

      <h2 class="mt-8 text-2xl">Where your prompts go</h2>
      <p>
        By default <code>lt</code> talks to Ollama on your own machine, with no API key. Point it at a hosted provider
        and your prompts go to that provider. The agent's web search and URL fetch tools go online too.
      </p>

      <h2 class="mt-8 text-2xl">Careful by design</h2>
      <p>
        <code>lt cmd</code> and the agent ask before they run a command, unless you skip that with <code class="whitespace-nowrap">--yes</code>
        or use <code>lt quick</code>. Dangerous commands are flagged, agent changes can be rolled back with
        <code>lt undo</code>, and every tool call is recorded in an audit log.
      </p>

      <h2 class="mt-8 text-2xl">Open source</h2>
      <p>
        LlamaTerm is written in Go and released under the MIT License. The
        <a :href="REPO">source is on GitHub</a>, and the <RouterLink to="/docs">documentation</RouterLink> covers the
        commands.
      </p>
    </GlassSurface>

    <GlassSurface as="figure" blur class="p-4 sm:p-6">
      <AsciiLlama />
      <figcaption class="mt-3 text-center text-sm text-muted-foreground">
        The llama from an early version of LlamaTerm, kept character for character.
      </figcaption>
    </GlassSurface>
  </div>
</template>
