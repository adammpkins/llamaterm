<script setup lang="ts">
import { ArrowRight } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import CodeBlock from '@/components/CodeBlock.vue'
import CommandText from '@/components/CommandText.vue'
import HeroScene from '@/components/HeroScene.vue'
import InstallTabs from '@/components/InstallTabs.vue'
import ProductScene from '@/components/ProductScene.vue'
import TerminalDemo from '@/components/TerminalDemo.vue'
import WaveLine from '@/components/WaveLine.vue'
import { Button } from '@/components/ui/button'
import { REPO } from '@/content/site'

const FIRST_STEPS = 'lt setup\nlt ask "How do I find large files in Linux?"'

const moments = [
  {
    kind: 'ask',
    title: 'An agent that asks first',
    text: 'lt agent reads, searches and writes files, runs commands and searches the web. Writing and running ask first, and you can accept just part of a change.',
    more: 'How the agent works',
    to: '/docs/#agent',
  },
  {
    kind: 'undo',
    title: 'And a way back',
    text: 'The state before each turn that changes files is kept. Your own hooks can block a tool call, and every call goes in an audit log.',
    more: 'Undo and checkpoints',
    to: '/docs/#undo',
  },
] as const

const features = [
  {
    title: 'Ask, or get a command',
    text: 'Ask questions, pipe in logs, explain a file or fix an error. lt cmd writes a shell command, asks before running it and warns about dangerous ones.',
    code: 'lt cmd "compress all images in this folder"',
    to: '/docs/#getting-started',
  },
  {
    title: 'Your model, your server',
    text: 'Ollama by default, or any OpenAI-compatible API. lt setup gets a model running, lt doctor checks it and lt swarm asks several at once.',
    code: 'lt --base-url http://localhost:1234/v1 ask "Hello"',
    to: '/docs/#supported-providers',
  },
  {
    title: 'Context when you need it',
    text: 'Project memory, named sessions, roles, @file and @url references, your own documents, images and MCP tools.',
    code: 'lt ask --rag handbook "what\'s the retry policy?"',
    to: '/docs/#retrieval-rag',
  },
  {
    title: 'One binary, in your shell',
    text: 'A single Go binary for Windows, macOS and Linux. A Ctrl-G widget turns what you typed into a command in bash, zsh or fish.',
    code: 'source <(lt widget zsh)',
    to: '/docs/#shell-widget',
  },
]
</script>

<template>
  <div>
    <section class="hero" aria-labelledby="hero-title">
      <HeroScene />
      <div class="hero-content shell">
        <div class="hero-text">
          <h1 id="hero-title">AI assistant in your&nbsp;terminal</h1>
          <p class="hero-lead">
            Ask questions, write shell commands and run agent tasks with <code>lt</code>, against any OpenAI-compatible
            API. It works out of the box with Ollama on your own machine.
          </p>
          <!-- Shown once: on phones before the llama and the install block, else after
               it. So the order on screen is also the one of the keyboard and of readers. -->
          <div class="hero-buttons mt-5 flex flex-wrap gap-3">
            <Button as-child size="lg" class="font-semibold">
              <RouterLink to="/docs/#getting-started">Get started</RouterLink>
            </Button>
            <Button as-child size="lg" variant="secondary" class="font-semibold">
              <a :href="REPO">View on GitHub</a>
            </Button>
          </div>
          <InstallTabs class="hero-install mt-5" />
          <div class="hero-buttons-after mt-5 flex flex-wrap gap-3">
            <Button as-child size="lg" class="font-semibold">
              <RouterLink to="/docs/#getting-started">Get started</RouterLink>
            </Button>
            <Button as-child size="lg" variant="secondary" class="font-semibold">
              <a :href="REPO">View on GitHub</a>
            </Button>
          </div>
        </div>
        <div class="hero-space" data-stage />
      </div>
    </section>

    <section class="demo-sky" aria-labelledby="demo-title">
      <TerminalDemo class="shell">
        <h2 id="demo-title">See it work</h2>
      </TerminalDemo>
    </section>

    <WaveLine />

    <section class="what" aria-labelledby="features-title">
      <h2 id="features-title" class="shell">What it does</h2>
      <article v-for="moment in moments" :key="moment.kind" class="moment" :data-kind="moment.kind">
        <div class="shell moment-inner">
          <div class="moment-text">
            <h3>{{ moment.title }}</h3>
            <p><CommandText :text="moment.text" /></p>
            <RouterLink :to="moment.to" class="arrow-link">
              {{ moment.more }}<ArrowRight class="size-4" aria-hidden="true" />
            </RouterLink>
          </div>
          <ProductScene v-reveal :kind="moment.kind" />
        </div>
      </article>

      <ul class="shell features">
        <li v-for="feature in features" :key="feature.title" class="feature">
          <h3>
            <RouterLink :to="feature.to" class="arrow-link">
              {{ feature.title }}<ArrowRight class="size-4" aria-hidden="true" />
            </RouterLink>
          </h3>
          <p class="text-muted-foreground"><CommandText :text="feature.text" /></p>
          <CodeBlock wrap quiet :code="feature.code" lang="bash" :label="`${feature.title} example`" />
        </li>
      </ul>
    </section>

    <div class="closing-sky">
      <section v-reveal class="shell closing" aria-labelledby="closing-title">
        <div>
          <h2 id="closing-title">Try it with a local model</h2>
          <p class="mt-3 text-muted-foreground sm:text-lg">
            Install <code>lt</code>, run <code>lt setup</code> and ask your first question.
          </p>
          <div class="mt-6 flex flex-wrap gap-3">
            <Button as-child size="lg" class="font-semibold">
              <RouterLink to="/docs/#installation">Install LlamaTerm</RouterLink>
            </Button>
            <Button as-child size="lg" variant="secondary" class="font-semibold">
              <RouterLink to="/docs/">Read the docs</RouterLink>
            </Button>
          </div>
        </div>
        <CodeBlock wrap :code="FIRST_STEPS" lang="bash" label="first steps" />
      </section>
    </div>
  </div>
</template>

<style scoped>
/* The first screen. The scene lies behind everything and ends in the page's colour. */
.hero {
  position: relative;
  isolation: isolate;
}

.hero-scene {
  z-index: -1;
}

.hero-content {
  /* Clicks beside the text are for the scene behind and its switch. */
  pointer-events: none;
  display: grid;
  padding-top: calc(var(--header-height) + 1rem);
}

.hero h1 {
  font-size: var(--heading-hero);
  line-height: var(--heading-hero-leading);
}

.hero-lead {
  margin-top: 1rem;
  color: var(--muted-foreground);
  line-height: 1.55;
}

.hero-text {
  pointer-events: auto;
  min-width: 0;
}

.hero .hero-buttons {
  display: none;
}

/* Phones: text, buttons, the llama, and the install block under the waves. The
   scene fills the rows down to the llama's. */
@media (width < 48rem) {
  .hero {
    display: grid;
    grid-template: repeat(5, auto) / minmax(0, 1fr);
  }

  .hero-content,
  .hero-text {
    display: contents;
  }

  .hero-scene {
    grid-area: 1 / 1 / 5 / 2;
  }

  .hero h1,
  .hero-lead,
  .hero .hero-buttons,
  .hero-install {
    margin-inline: var(--gutter);
  }

  .hero h1 {
    padding-top: calc(var(--header-height) + 1rem);
  }

  .hero .hero-buttons {
    display: flex;
  }

  .hero .hero-buttons-after {
    display: none;
  }

  .hero-space {
    grid-row: 4;
  }

  .hero-install {
    grid-row: 5;
  }
}

/* Below the text the llama gets its own part of the stage. */
.hero-space {
  height: 31rem;
}

@media (min-width: 40rem) {
  .hero-space {
    height: 38rem;
  }
}

@media (min-width: 64rem) {
  .hero-content {
    grid-template-columns: minmax(0, 36.5rem) minmax(0, 1fr);
    column-gap: 2rem;
    --hero: clamp(53rem, 100svh, 68rem);
    min-height: var(--hero);
    /* The buttons stand between two crests: see the test for it. */
    padding-bottom: calc(var(--hero) * 0.178 - 0.9rem);
    align-items: end;
  }

  .hero-lead {
    max-width: 34rem;
    font-size: 1.125rem;
  }

  .hero-space {
    align-self: stretch;
  }
}

/* A tall screen has room to breathe, and the heading stays near the llama's ears. */
@media (min-width: 90rem) and (min-height: 60rem) {
  .hero h1 {
    font-size: calc(var(--heading-hero) * 1.12);
  }

  .hero-lead {
    margin-top: 1.5rem;
    font-size: 1.25rem;
    max-width: 36rem;
  }

  .hero-text {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    row-gap: 0.875rem;
  }
}

/* Under the waves a little light is left, low behind the terminal. */
.demo-sky {
  --glow-x: 70%;
  --glow: rgb(150 84 214 / 0.4), rgb(104 66 184 / 0.2) 50%;
  padding-block: 3rem 2.5rem;
}

/* Each glow reaches past its section and fades out before its own edge. */
.demo-sky,
.moment {
  position: relative;
  isolation: isolate;
}

.demo-sky::before,
.moment::before {
  content: '';
  position: absolute;
  inset: -7rem 0;
  z-index: -1;
  pointer-events: none;
  background: radial-gradient(ellipse max(24rem, 52vw) 50% at var(--glow-x) 50%, var(--glow), transparent);
}

.demo-sky::before {
  top: 0;
}

.what {
  padding-top: 2.5rem;
}

/* Two moments, one from each side, each with its own patch of dusk. */
.moment {
  padding-block: 2.5rem 3rem;
}

.moment-inner {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.75rem 5rem;
  align-items: center;
}

.moment[data-kind='ask'] {
  --glow-x: 72%;
  --glow: rgb(240 116 186 / 0.5), rgb(168 88 214 / 0.3) 42%;
}

.moment[data-kind='undo'] {
  --glow-x: 28%;
  --glow: rgb(146 108 250 / 0.5), rgb(120 72 200 / 0.28) 42%;
}

.moment h3 {
  font-family: var(--font-display);
  font-size: var(--heading-moment);
  font-weight: var(--heading-weight);
  font-synthesis: none;
  letter-spacing: var(--heading-tracking);
  line-height: var(--heading-section-leading);
}

.moment p {
  margin: 0.75rem 0 1rem;
  line-height: 1.7;
  color: var(--muted-foreground);
}

.arrow-link {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  font-weight: 600;
  text-underline-offset: 4px;
}

.moment .arrow-link {
  color: var(--link);
}

.arrow-link svg {
  flex: none;
  color: var(--dusk-pink);
  transition: transform var(--duration-fast) var(--ease-standard);
}

.arrow-link:hover {
  text-decoration: underline;
}

.arrow-link:hover svg {
  transform: translateX(3px);
}

/* The rest, as a quiet list: name, what it is, one command. */
.features {
  margin-top: 2rem;
}

.feature {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.5rem 3rem;
  align-items: start;
  border-top: 1px solid var(--border);
  padding-block: 1.25rem;
}

.feature p {
  font-size: 0.9375rem;
  line-height: 1.65;
}

@media (min-width: 64rem) {
  .demo-sky {
    padding-block: 4rem 3.5rem;
  }

  .what {
    padding-top: 3.5rem;
  }

  .moment {
    padding-block: 2.5rem;
  }

  /* The first scene starts beside the heading, not below it. */
  .moment[data-kind='ask'] {
    margin-top: -4.5rem;
  }

  .moment-inner {
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  }

  .moment[data-kind='undo'] .moment-inner {
    grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  }

  .moment[data-kind='undo'] .moment-text {
    order: 2;
  }

  .moment p {
    font-size: 1.0625rem;
  }

  .feature {
    grid-template-columns: 17rem minmax(0, 1fr) 25rem;
  }
}

/* The last of the light, low over the waves of the footer. It reaches down
   behind them, so it seems to come from there. */
.closing-sky {
  margin-bottom: calc(-1 * var(--finale-height));
  padding-bottom: var(--finale-height);
  background: radial-gradient(
    ellipse 62rem 22rem at 74% calc(100% - 2rem),
    rgb(240 122 190 / 0.5),
    rgb(190 100 220 / 0.32) 32%,
    rgb(118 86 212 / 0.16) 62%,
    transparent
  );
}

.closing {
  display: grid;
  gap: 1.5rem 4rem;
  align-items: center;
  padding-block: 4rem 1.5rem;
}

@media (min-width: 64rem) {
  .closing {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    padding-block: 6rem 3rem;
  }
}
</style>
