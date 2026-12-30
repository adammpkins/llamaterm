<script setup lang="ts">
import { Undo2 } from '@lucide/vue'
import GlassSurface from './GlassSurface.vue'

// A terminal on glass over the file it is about. The terminal text is what
// lt 2.4.0 printed for this example; only the dimmed lines are cut short.
const props = defineProps<{ kind: 'ask' | 'undo' }>()

type Tone = 'prompt' | 'tool' | 'minus' | 'plus' | 'muted' | 'done'
const sessions: Record<typeof props.kind, { label: string; lines: [string, Tone?][] }> = {
  ask: {
    label: 'The agent asks before it changes retry.go',
    lines: [
      ['$ lt agent "try five times instead of three"', 'prompt'],
      ['→ read_file {"path": "retry.go"}', 'tool'],
      ['→ edit_file {"path": "retry.go", "old": "const maxRetries = 3", "new": "const maxRetries = 5"}', 'tool'],
      [''],
      ['edit_file'],
      ['retry.go'],
      ['- const maxRetries = 3', 'minus'],
      ['+ const maxRetries = 5', 'plus'],
      ['Proceed? [y/N/r = review each change]: '],
    ],
  },
  undo: {
    label: 'Undo gives retry.go back as it was',
    lines: [
      ['$ lt undo restore last', 'prompt'],
      ['Restoring to turn 1 (backend: git)...'],
      ['✓ Working tree restored to checkpoint.', 'done'],
      ['To undo this restore: lt undo restore 2', 'muted'],
    ],
  },
}
const file = [
  [3, 'const maxRetries = 3'],
  [4, ''],
  [5, 'func retry(do func() error) error {'],
  [6, '  for i := 0; i < maxRetries; i++ {'],
] as const
</script>

<template>
  <div class="product-scene" :data-kind="kind" role="img" :aria-label="sessions[kind].label">
    <div class="file" aria-hidden="true">
      <p class="file-name">
        retry.go
        <span v-if="kind === 'undo'" class="restored"><Undo2 class="size-3.5" /> as it was</span>
      </p>
      <pre><span v-if="kind === 'undo'" class="row gone"><i>3</i>const maxRetries = 5</span><span v-for="[n, text] in file" :key="n" class="row" :class="{ marked: n === 3 }"><i>{{ n }}</i>{{ text }}</span></pre>
    </div>
    <GlassSurface class="terminal" aria-hidden="true">
      <pre><span v-for="([text, tone], i) in sessions[kind].lines" :key="i" class="line" :data-tone="tone">{{ text }}<b v-if="text.startsWith('Proceed')" class="caret" /></span></pre>
    </GlassSurface>
  </div>
</template>

<style scoped>
.product-scene {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  font-size: 0.75rem;
  line-height: 1.7;
}

pre {
  font-size: inherit;
}

.file {
  grid-column: 1 / -1;
  grid-row: 1;
  margin-left: 1.5rem;
  overflow: hidden;
  border-radius: var(--glass-radius);
  padding: 0.75rem 0 4rem;
  background: linear-gradient(160deg, #4a2a6d, #35204f);
  box-shadow: inset 0 1px 0 rgb(255 220 246 / 0.28);
  color: var(--terminal-fg);
}

.file-name {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 0.5rem;
  padding: 0 1rem;
  font-family: var(--font-code);
  color: var(--muted-foreground);
}

.restored {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  font-family: var(--font-body);
  color: #ffc4e4;
}

.row {
  display: block;
  padding: 0 1rem;
  white-space: pre;
}

.row i {
  display: inline-block;
  width: 1.5rem;
  font-style: normal;
  color: #c8b6e4;
}

.marked {
  background: rgb(255 156 208 / 0.16);
  box-shadow: inset 2px 0 0 var(--dusk-pink);
}

/* The change that is taken back. */
.gone {
  color: #c8b6e4;
  text-decoration: line-through;
  text-decoration-color: var(--dusk-pink);
}

.terminal {
  z-index: 1;
  grid-column: 1 / -1;
  grid-row: 2;
  margin-top: -3.25rem;
  padding: 1rem;
  background: rgb(22 13 38 / 0.62);
  box-shadow: 0 1.5rem 3rem -1rem rgb(10 4 20 / 0.7);
}

.line {
  display: block;
  min-height: 1.7em;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  color: var(--terminal-fg);
}

.line[data-tone='prompt'] {
  color: var(--terminal-prompt);
}

.line[data-tone='tool'] {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: var(--terminal-tool);
}

.line[data-tone='minus'] {
  color: #ffb0bd;
}

.line[data-tone='plus'],
.line[data-tone='done'] {
  color: var(--terminal-success);
}

.line[data-tone='muted'] {
  color: var(--terminal-muted);
}

.caret {
  display: inline-block;
  width: 0.55em;
  height: 1.15em;
  vertical-align: text-bottom;
  background: var(--terminal-prompt);
}

@media (min-width: 40rem) {
  .product-scene {
    font-size: 0.8125rem;
  }

  .file {
    grid-column: 5 / -1;
    margin-left: 0;
  }

  .terminal {
    grid-column: 1 / 12;
    padding: 1.25rem 1.5rem;
  }

  /* Undo mirrors it, so that the two lean towards their texts. */
  [data-kind='undo'] .file {
    grid-column: 1 / 9;
  }

  [data-kind='undo'] .terminal {
    grid-column: 2 / -1;
  }
}
</style>
