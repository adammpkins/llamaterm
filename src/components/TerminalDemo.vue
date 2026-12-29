<script setup lang="ts">
import { Pause, Play, RotateCcw } from '@lucide/vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useMotion } from '@/composables/useMotion'
import { scenarios, type Scenario, type Step } from '@/content/scenarios'
import GlassSurface from './GlassSurface.vue'

// Roughly a brisk typist, with a beat before each reply.
const CHAR_MS = 45
const PAUSE_MS = 600
/** Time to see the finished example before it starts to play. */
const READ_MS = 1400

interface Segment {
  text: string
  tone: string
}

const lead = (step: Step) => (step.kind === 'print' ? '' : step.prompt)
const toneOf = (step: Step) => (step.kind === 'print' ? (step.tone ?? 'out') : 'out')
/** A printed step appears at once; a typed one takes a tick per character. */
const length = (step: Step) => (step.kind === 'print' ? 1 : step.text.length)
const total = (scenario: Scenario) => scenario.steps.reduce((sum, step) => sum + length(step), 0)

function frame(scenario: Scenario, ticks: number): Segment[] {
  // Before anything is typed, show the waiting prompt instead of an empty box.
  if (ticks === 0) return [{ text: lead(scenario.steps[0]), tone: 'prompt' }]
  const lines: Segment[] = []
  let left = ticks
  for (const step of scenario.steps) {
    if (left <= 0) break
    const shown = Math.min(left, length(step))
    if (step.kind !== 'print') lines.push({ text: lead(step), tone: 'prompt' })
    const text = step.kind === 'print' ? step.text : step.text.slice(0, shown)
    lines.push({ text: `${text}\n`, tone: toneOf(step) })
    left -= shown
  }
  // A closing newline would add an empty row under the last line.
  const last = lines[lines.length - 1]
  last.text = last.text.replace(/\n$/, '')
  return lines
}

const { moving, reduced: reducedMotion } = useMotion()
const active = ref(scenarios[0].id)
const scenario = computed(() => scenarios.find((item) => item.id === active.value)!)
// Until it plays, the first example stands there finished.
const ticks = ref(total(scenarios[0]))
const playing = ref(false)
const root = ref<HTMLElement>()
let timer: number | undefined
let wait: number | undefined
let observer: IntersectionObserver | undefined
let seen = false

const done = computed(() => ticks.value >= total(scenario.value))
const visible = computed(() => frame(scenario.value, ticks.value))
// The finished text holds the box open, so typing never moves the page.
const finished = computed(() => scenarios.map((item) => ({ id: item.id, lines: frame(item, total(item)) })))

function delay() {
  let left = ticks.value
  for (const step of scenario.value.steps) {
    if (left < length(step)) return step.kind === 'print' || left === 0 ? PAUSE_MS : CHAR_MS
    left -= length(step)
  }
  return 0
}

function schedule() {
  window.clearTimeout(timer)
  if (!playing.value || done.value) {
    if (done.value) playing.value = false
    return
  }
  timer = window.setTimeout(() => {
    ticks.value++
    schedule()
  }, delay())
}

/** Its own Play button works even while the site's motion is paused. */
function restart(asked = false) {
  if (reducedMotion.value || !(asked || moving.value)) {
    ticks.value = total(scenario.value)
    playing.value = false
    return
  }
  ticks.value = 0
  playing.value = true
  schedule()
}

function toggle() {
  if (done.value) return restart(true)
  playing.value = !playing.value
  schedule()
}

function choose(id: string) {
  active.value = id
  seen = true
  restart()
}

onMounted(() => {
  if (reducedMotion.value) return
  observer = new IntersectionObserver(
    ([entry]) => {
      window.clearTimeout(wait)
      if (seen || !entry.isIntersecting) return
      wait = window.setTimeout(() => {
        if (seen || !moving.value) return
        seen = true
        restart()
      }, READ_MS)
    },
    { threshold: 0.8 },
  )
  observer.observe(root.value!)
})

watch(moving, (moves) => {
  if (!moves) restart()
})

onBeforeUnmount(() => {
  window.clearTimeout(wait)
  window.clearTimeout(timer)
  observer?.disconnect()
})
</script>

<template>
  <div ref="root" class="demo">
    <div class="min-w-0">
      <slot />
      <div class="choices" role="group" aria-label="Choose an example">
        <button v-for="item in scenarios" :key="item.id" type="button" class="choice" :aria-pressed="item.id === active" @click="choose(item.id)">
          {{ item.label }}
        </button>
      </div>
    </div>

    <GlassSurface class="min-w-0 self-start">
      <div class="flex items-center justify-between gap-2 border-b border-border py-1.5 pr-2 pl-4">
        <p class="text-xs" style="color: var(--terminal-muted)">Example session. Model replies vary.</p>
        <div class="flex gap-1">
          <button type="button" class="control" :aria-label="playing ? 'Pause' : 'Play'" @click="toggle">
            <Pause v-if="playing" class="size-4" aria-hidden="true" />
            <Play v-else class="size-4" aria-hidden="true" />
          </button>
          <button type="button" class="control" aria-label="Replay" @click="restart(true)">
            <RotateCcw class="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div class="grid p-4 text-[0.8125rem] leading-6 sm:p-5">
        <!-- Screen readers get the whole script at once, not a stream of letters. -->
        <pre class="sr-only">{{ finished.find((item) => item.id === active)!.lines.map((line) => line.text).join('') }}</pre>
        <pre
          v-for="item in finished"
          :key="item.id"
          class="invisible col-start-1 row-start-1 whitespace-pre-wrap"
          aria-hidden="true"
        ><span v-for="(line, i) in item.lines" :key="i">{{ line.text }}</span></pre>
        <pre
          class="col-start-1 row-start-1 whitespace-pre-wrap"
          aria-hidden="true"
          data-testid="terminal-output"
          :data-done="done"
        ><span v-for="(line, i) in visible" :key="i" :data-tone="line.tone">{{ line.text }}</span></pre>
      </div>
    </GlassSurface>
  </div>
</template>

<style scoped>
.demo {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.5rem 4rem;
}

.demo .glass {
  background: rgb(19 12 36 / 0.86);
}

.choices {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1.25rem;
  margin-top: 1rem;
}

.choice {
  position: relative;
  padding: 0.5rem 0;
  text-align: left;
  color: var(--muted-foreground);
  transition: color var(--duration-fast) var(--ease-standard);
}

.choice:hover {
  color: var(--foreground);
}

.choice[aria-pressed='true'] {
  color: var(--foreground);
  font-weight: 600;
  box-shadow: 0 1.5px 0 var(--dusk-pink);
}

/* Beside the terminal the examples form a list with a fine line along it. */
@media (min-width: 64rem) {
  .demo {
    grid-template-columns: minmax(0, 17rem) minmax(0, 1fr);
  }

  .choices {
    flex-direction: column;
    gap: 0;
    margin-top: 1.5rem;
    border-left: 1px solid var(--border);
  }

  .choice {
    padding: 0.5rem 0 0.5rem 1.25rem;
  }

  .choice[aria-pressed='true'] {
    box-shadow: -1.5px 0 0 var(--dusk-pink);
  }
}

.control {
  display: inline-flex;
  width: 2rem;
  height: 2rem;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-sm);
  color: var(--terminal-fg);
}

.control:hover {
  background: var(--accent);
}

pre {
  color: var(--terminal-fg);
  overflow-wrap: anywhere;
}

[data-tone='prompt'] {
  color: var(--terminal-prompt);
}

[data-tone='muted'] {
  color: var(--terminal-muted);
}

[data-tone='tool'] {
  color: var(--terminal-tool);
}

[data-tone='warning'] {
  color: var(--terminal-warning);
}
</style>
