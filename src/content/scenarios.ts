// Scripted examples. Commands come from the README; prompts and status lines
// follow what lt 2.2.0 prints; model answers are made up and labelled as such.
export type Tone = 'out' | 'muted' | 'tool' | 'warning'

export type Step =
  | { kind: 'type'; prompt: string; text: string }
  | { kind: 'print'; text: string; tone?: Tone }
  | { kind: 'answer'; prompt: string; text: string }

export interface Scenario {
  id: string
  label: string
  steps: Step[]
}

export const scenarios: Scenario[] = [
  {
    id: 'cmd',
    label: 'Get a command',
    steps: [
      { kind: 'type', prompt: '$ ', text: 'lt cmd "find all .go files modified in the last week"' },
      { kind: 'print', text: 'Command: find . -name "*.go" -mtime -7' },
      { kind: 'answer', prompt: 'Run this command? [y/N]: ', text: 'n' },
      { kind: 'print', text: 'Command not executed.', tone: 'muted' },
    ],
  },
  {
    id: 'pipe',
    label: 'Explain an error',
    steps: [
      { kind: 'type', prompt: '$ ', text: 'lt ask "What\'s wrong here? @error.log"' },
      {
        kind: 'print',
        text: 'The log shows "address already in use" on port 8080: another\nprocess is listening there. Stop it, or start your server on a\ndifferent port.',
      },
    ],
  },
  {
    id: 'agent',
    label: 'Run the agent',
    steps: [
      { kind: 'type', prompt: '$ ', text: 'lt agent "create hello.txt with \'hi\', then read it back"' },
      { kind: 'print', text: '→ write_file {"path":"hello.txt","content":"hi"}', tone: 'tool' },
      { kind: 'print', text: 'write_file\nhello.txt (2 bytes)' },
      { kind: 'answer', prompt: 'Proceed? [y/N/r = review each change]: ', text: 'y' },
      { kind: 'print', text: '→ read_file {"path":"hello.txt"}', tone: 'tool' },
      { kind: 'print', text: 'I created hello.txt and read it back. It contains "hi".' },
    ],
  },
  {
    id: 'widget',
    label: 'Ctrl-G widget',
    steps: [
      { kind: 'print', text: '# after: source <(lt widget zsh)', tone: 'muted' },
      { kind: 'type', prompt: '$ ', text: 'list pdfs changed this week' },
      { kind: 'print', text: '# press Ctrl-G', tone: 'muted' },
      { kind: 'print', text: '$ find . -name "*.pdf" -mtime -7' },
    ],
  },
]
