<script setup lang="ts">
import { Pause, Play, RotateCcw } from '@lucide/vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useReducedMotion } from '@/composables/useReducedMotion'
import { scenarios, type Scenario, type Step } from '@/content/scenarios'
import GlassSurface from './GlassSurface.vue'

// Roughly a brisk typist, with a beat before each reply.
const CHAR_MS = 45
const PAUSE_MS = 600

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

const reducedMotion = useReducedMotion()
const active = ref(scenarios[0].id)
const scenario = computed(() => scenarios.find((item) => item.id === active.value)!)
const ticks = ref(0)
const playing = ref(false)
const root = ref<HTMLElement>()
let timer: number | undefined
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

function restart() {
  if (reducedMotion.value) {
    ticks.value = total(scenario.value)
    playing.value = false
    return
  }
  ticks.value = 0
  playing.value = true
  schedule()
}

function toggle() {
  if (done.value) return restart()
  playing.value = !playing.value
  schedule()
}

function choose(id: string) {
  active.value = id
  seen = true
  restart()
}

onMounted(() => {
  if (reducedMotion.value) {
    ticks.value = total(scenario.value)
    return
  }
  observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting || seen) return
      seen = true
      restart()
    },
    { threshold: 0.25 },
  )
  observer.observe(root.value!)
})

watch(reducedMotion, (reduced) => {
  if (reduced) restart()
})

onBeforeUnmount(() => {
  window.clearTimeout(timer)
  observer?.disconnect()
})
</script>

<template>
  <GlassSurface blur class="p-3 sm:p-4">
    <div ref="root">
      <div class="flex flex-wrap gap-2" role="group" aria-label="Choose an example">
        <button
          v-for="item in scenarios"
          :key="item.id"
          type="button"
          class="rounded-full border border-border px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground aria-pressed:bg-accent aria-pressed:text-accent-foreground"
          :aria-pressed="item.id === active"
          @click="choose(item.id)"
        >
          {{ item.label }}
        </button>
      </div>

      <div class="mt-3 overflow-hidden rounded-lg border border-border" style="background: var(--terminal-bg)">
        <div class="flex items-center justify-between gap-2 border-b border-border px-3 py-1.5">
          <p class="text-xs" style="color: var(--terminal-muted)">Example session. Model replies vary.</p>
          <div class="flex gap-1">
            <button type="button" class="control" :aria-label="playing ? 'Pause' : 'Play'" @click="toggle">
              <Pause v-if="playing" class="size-4" aria-hidden="true" />
              <Play v-else class="size-4" aria-hidden="true" />
            </button>
            <button type="button" class="control" aria-label="Replay" @click="restart">
              <RotateCcw class="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div class="grid p-3 text-[0.8125rem] leading-6 sm:p-4">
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
      </div>
    </div>
  </GlassSurface>
</template>

<style scoped>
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
