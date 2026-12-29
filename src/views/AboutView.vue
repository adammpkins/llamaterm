<script setup lang="ts">
import { RouterLink } from 'vue-router'
import fontLicence from '@/assets/fonts/Woolhem-OFL.txt?url&no-inline'
import { REPO } from '@/content/site'
</script>

<template>
  <div class="page-sky pb-16">
    <section class="shell prose-lt">
      <div class="max-w-[42rem]">
        <h1>About LlamaTerm</h1>
        <p>
          LlamaTerm is an AI assistant for the terminal. Its command is <code>lt</code>: ask a question, pipe in an error,
          get a shell command, or hand a task to an agent that can work with your files.
        </p>

        <h2 class="mt-12">Where your prompts go</h2>
        <p>
          By default <code>lt</code> talks to Ollama on your own machine, with no API key. Point it at a hosted provider
          and your prompts go to that provider. The agent's web search and URL fetch tools go online too.
        </p>

        <h2 class="mt-12">Careful by design</h2>
        <p>
          <code>lt cmd</code> and the agent ask before they run a command, unless you skip that with <code class="whitespace-nowrap">--yes</code>
          or use <code>lt quick</code>. Dangerous commands are flagged, agent changes can be rolled back with
          <code>lt undo</code>, and every tool call is recorded in an audit log.
        </p>

        <h2 class="mt-12">Open source</h2>
        <p>
          LlamaTerm is written in Go and released under the MIT License. The
          <a :href="REPO">source is on GitHub</a>, and the <RouterLink to="/docs">documentation</RouterLink> covers the
          commands.
        </p>
        <p>
          The headings on this site are set in Woolhem, a changed version of Caprasimo by The Caprasimo Project Authors,
          under the <a :href="fontLicence">SIL Open Font License</a>.
        </p>
      </div>
    </section>
  </div>
</template>
