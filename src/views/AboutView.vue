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
          get a shell command, or hand a task to an agent that can work with your files. <code>lt setup</code> gets a model
          running, the agent remembers a project and lets you accept part of a change, and <code>lt swarm</code> asks
          several models and keeps the best answer.
        </p>

        <h2 class="mt-12">In your terminal since August 2023</h2>
        <p>
          That's before Claude Code and before the Codex CLI. The first version was a Python script around llama.cpp that
          answered questions and wrote Linux commands, all on your own machine. The llama doesn't like to bring it up.
        </p>

        <h2 class="mt-12">Where your prompts go</h2>
        <p>
          By default <code>lt</code> talks to Ollama on your own machine, with no API key. Point it at a hosted provider
          and your prompts go to that provider. The agent's web search sends its queries to public search services, and
          fetching a web page goes online too.
        </p>

        <h2 class="mt-12">Careful by design</h2>
        <p>
          <code>lt cmd</code> and the agent ask before they run a command, unless you turn that off with
          <code class="whitespace-nowrap">--yes</code> or <code class="whitespace-nowrap">confirm_commands: false</code>;
          <code>lt quick</code> never asks. Dangerous commands are flagged, the agent's file changes can be rolled back with
          <code>lt undo</code>, and every tool call of the agent is recorded in an audit log.
        </p>

        <h2 class="mt-12">Open source</h2>
        <p>
          LlamaTerm is written in Go and released under the MIT License. The
          <a :href="REPO">source is on GitHub</a>, and the <RouterLink to="/docs/">documentation</RouterLink> covers the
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
