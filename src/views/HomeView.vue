<script setup lang="ts">
import { BookOpen, Bot, Layers, Plug, Terminal, Undo2 } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import AsciiLlama from '@/components/AsciiLlama.vue'
import CodeBlock from '@/components/CodeBlock.vue'
import CommandText from '@/components/CommandText.vue'
import GlassSurface from '@/components/GlassSurface.vue'
import InstallTabs from '@/components/InstallTabs.vue'
import TerminalDemo from '@/components/TerminalDemo.vue'
import { Button } from '@/components/ui/button'
import { REPO } from '@/content/site'

const features = [
  {
    icon: Terminal,
    title: 'Ask, or get a command',
    text: 'Ask questions, pipe in logs, explain a file or fix an error. lt cmd writes a shell command, asks before running it and warns about dangerous ones.',
    code: 'lt cmd "compress all images in this folder"',
    to: '/docs#getting-started',
  },
  {
    icon: Bot,
    title: 'An agent with tools',
    text: 'lt agent reads, searches and writes files, runs commands and searches the web. Writing and running ask for your confirmation first.',
    code: 'lt agent --plan "add a --json flag to the list command"',
    to: '/docs#agent',
  },
  {
    icon: Undo2,
    title: 'Undo and guard rails',
    text: 'The state before each turn that changes files is kept. Your own hooks can block a tool call, and every call goes in an audit log.',
    code: 'lt undo restore last',
    to: '/docs#undo',
  },
  {
    icon: Plug,
    title: 'Your model, your server',
    text: 'Ollama by default, plus LM Studio, llama.cpp, OpenAI, Azure OpenAI and other OpenAI-compatible APIs. MCP servers add more tools.',
    code: 'lt --base-url http://localhost:1234/v1 ask "Hello"',
    to: '/docs#supported-providers',
  },
  {
    icon: Layers,
    title: 'Context when you need it',
    text: 'Named sessions, roles, @file and @url references, indexes over your own documents, images and JSON-schema output.',
    code: 'lt ask --rag handbook "what\'s the retry policy?"',
    to: '/docs#retrieval-rag',
  },
  {
    icon: BookOpen,
    title: 'One binary, in your shell',
    text: 'A single Go binary for Windows, macOS and Linux. A Ctrl-G widget turns what you typed into a command in bash, zsh or fish.',
    code: 'source <(lt widget zsh)',
    to: '/docs#shell-widget',
  },
]
</script>

<template>
  <div class="space-y-10 sm:space-y-16">
    <div class="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <GlassSurface as="section" blur class="min-w-0 p-5 sm:p-8">
        <h1 class="text-3xl leading-tight sm:text-5xl">AI assistant in your terminal</h1>
        <p class="mt-4 text-base text-muted-foreground sm:text-lg">
          Ask questions, write shell commands and run agent tasks with <code>lt</code>, against any OpenAI-compatible
          API. It works out of the box with Ollama on your own machine.
        </p>
        <InstallTabs class="mt-6" />
        <div class="mt-5 flex flex-wrap gap-3">
          <Button as-child size="lg" class="font-semibold">
            <RouterLink to="/docs#getting-started">Get started</RouterLink>
          </Button>
          <Button as-child size="lg" variant="secondary" class="font-semibold">
            <a :href="REPO">View on GitHub</a>
          </Button>
        </div>
      </GlassSurface>

      <GlassSurface blur class="flex min-w-0 items-center p-3 sm:p-6">
        <AsciiLlama />
      </GlassSurface>
    </div>

    <section aria-labelledby="demo-title">
      <h2 id="demo-title" class="sky-heading mb-4 text-2xl sm:text-3xl">See it work</h2>
      <TerminalDemo />
    </section>

    <section aria-labelledby="features-title">
      <h2 id="features-title" class="sky-heading mb-4 text-2xl sm:text-3xl">What it does</h2>
      <ul class="grid grid-cols-1 gap-4 md:grid-cols-2">
        <GlassSurface v-for="feature in features" :key="feature.title" v-reveal as="li" blur class="flex min-w-0 flex-col p-5">
          <component :is="feature.icon" class="size-6 text-link" aria-hidden="true" />
          <h3 class="mt-3 text-xl"><CommandText :text="feature.title" /></h3>
          <p class="mt-2 flex-1 leading-7 text-muted-foreground"><CommandText :text="feature.text" /></p>
          <CodeBlock wrap :code="feature.code" lang="bash" :label="`${feature.title} example`" />
          <RouterLink :to="feature.to" class="link self-start text-sm">
            Read the docs<span class="sr-only">: {{ feature.title }}</span>
          </RouterLink>
        </GlassSurface>
      </ul>
    </section>

    <GlassSurface v-reveal as="section" blur class="p-6 text-center sm:p-10">
      <h2 class="text-2xl sm:text-3xl">Try it with a local model</h2>
      <p class="mx-auto mt-3 max-w-xl text-muted-foreground">
        Start Ollama, install <code>lt</code> and ask your first question.
      </p>
      <CodeBlock wrap class="mx-auto max-w-xl text-left" code='lt ask "How do I find large files in Linux?"' lang="bash" label="first question" />
      <div class="mt-4 flex flex-wrap justify-center gap-3">
        <Button as-child size="lg">
          <RouterLink to="/docs#installation">Install LlamaTerm</RouterLink>
        </Button>
        <Button as-child size="lg" variant="secondary">
          <RouterLink to="/docs">Read the docs</RouterLink>
        </Button>
      </div>
    </GlassSurface>
  </div>
</template>
