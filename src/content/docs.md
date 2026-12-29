## Installation

Download a ready-made `lt` binary for Windows, macOS or Linux from the [v2.1.0 release](https://github.com/adammpkins/llama-terminal-completion/releases/tag/v2.1.0), unpack it and put `lt` on your `PATH`. Builds are published for 64-bit Intel/AMD and ARM.

On Windows, in PowerShell (for ARM64, replace `amd64` with `arm64`):

```powershell
$r = "https://github.com/adammpkins/llama-terminal-completion/releases/download/v2.1.0"
Invoke-WebRequest "$r/llama-terminal-completion_2.1.0_windows_amd64.zip" -OutFile lt.zip
Expand-Archive lt.zip -DestinationPath lt
.\lt\lt.exe version
```

On macOS (for an Intel Mac, replace `arm64` with `amd64`):

```bash
r=https://github.com/adammpkins/llama-terminal-completion/releases/download/v2.1.0
curl -fsSL "$r/llama-terminal-completion_2.1.0_darwin_arm64.tar.gz" | tar -xzf - lt
./lt version
```

On Linux (for ARM64, replace `amd64` with `arm64`):

```bash
r=https://github.com/adammpkins/llama-terminal-completion/releases/download/v2.1.0
curl -fsSL "$r/llama-terminal-completion_2.1.0_linux_amd64.tar.gz" | tar -xzf - lt
./lt version
```

### Build from source

Building needs Go, git and make.

```bash
# Quick install (requires Go)
curl -sSL https://raw.githubusercontent.com/adammpkins/llama-terminal-completion/main/install.sh | bash

# Or build from source
git clone https://github.com/adammpkins/llama-terminal-completion.git
cd llama-terminal-completion
make install
```

## Getting started

LlamaTerm works out of the box with [Ollama](https://ollama.ai) running on localhost.

```bash
# Ask questions
lt ask "What is the difference between TCP and UDP?"

# Generate shell commands
lt cmd "find all .go files modified in the last week"

# Pipe content
cat error.log | lt ask "What's wrong here?"
```

More examples:

```bash
# Interactive chat with memory
lt chat

# Analyze a file
lt explain main.go
lt explain config.yaml "What does this configure?"

# Debug errors
lt fix "Error: module not found"
npm run build 2>&1 | lt fix
```

## Configuration

Configure other providers with a config file, environment variables or command-line flags.

### Config file

The file is `~/.config/lt/config.yaml` on Linux, `%AppData%\lt\config.yaml` on Windows and `~/Library/Application Support/lt/config.yaml` on macOS. `lt config init` creates it in the right place and `lt config show` prints the current configuration. A `config.yaml` in the current folder is not read.

```yaml
base_url: https://api.openai.com/v1
model: gpt-4o-mini
api_key: sk-...
```

### Settings

These are the settings and their defaults:

```yaml
base_url: http://localhost:11434/v1
model: llama3.2
api_key: ""

max_tokens: 1024
temperature: 0.7
stream: true
confirm_commands: true
# shell: /bin/bash  # default: $SHELL, else sh; on Windows Git Bash, else PowerShell

default_role: ""                # role applied when no --role is given
structured_output_mode: auto    # --schema: auto | native | prompt
embedding_model: nomic-embed-text

# Agent (lt agent, lt chat --agent)
context_window: 0     # tokens the server accepts; 0 = ask the server
agent_max_tokens: 0   # limit for one agent answer; 0 = pick one that fits the window
repo_map: true        # show the model a map of the git repository
subagents: true       # let the model hand side tasks to a subagent
```

### Environment variables

```bash
export LT_BASE_URL=https://api.openai.com/v1
export LT_MODEL=gpt-4o-mini
export LT_API_KEY=sk-...
# or
export OPENAI_API_KEY=sk-...
```

### Command-line flags

```bash
lt --base-url https://api.openai.com/v1 --model gpt-4o ask "Hello"
```

## Supported providers

LlamaTerm works with any OpenAI-compatible API.

| Provider | Base URL | Notes |
|----------|----------|-------|
| Ollama | `http://localhost:11434/v1` | Default, no API key needed |
| LM Studio | `http://localhost:1234/v1` | Local GUI-based |
| llama.cpp | `http://localhost:8080/v1` | llama.cpp server |
| OpenAI | `https://api.openai.com/v1` | Requires API key |
| Azure OpenAI | Custom | Requires configuration |

## Commands

| Command | Description |
|---------|-------------|
| `lt ask <question>` | Ask a question (`-c` to copy, `--image`, `--schema`, `--rag`) |
| `lt cmd <description>` | Generate a shell command |
| `lt quick <description>` | Generate and run immediately |
| `lt copy <question>` | Ask and copy to clipboard |
| `lt chat` | Interactive chat session (`--agent` for tools in chat) |
| `lt agent <task>` | Run a multi-step agentic task with tools (alias: `lt do`) |
| `lt plan list\|show` | Saved plans from `lt agent --plan` |
| `lt undo [restore <n\|last>]` | List and restore the states before agent turns |
| `lt stats` | Tokens, time and tool calls of past agent runs (`--days`, `--json`) |
| `lt explain <file>` | Explain code or file contents |
| `lt fix <error>` | Get help fixing an error |
| `lt role list\|show\|add` | Manage roles (system-prompt presets) |
| `lt session list\|show\|rm` | Manage named sessions (persistent context) |
| `lt rag add\|list\|search\|rm` | Build and query embeddings-backed indexes |
| `lt mcp list\|tools` | Manage Model Context Protocol servers |
| `lt complete <buffer>` | Complete a command line into a shell command |
| `lt widget bash\|zsh\|fish` | Print a Ctrl-G command-line completion keybinding |
| `lt config show` | Show current configuration |
| `lt config init` | Create config file |
| `lt history list` | View saved conversations |
| `lt version` | Show version info |

## Command flags

```text
Global:
  --base-url    API base URL
  --api-key     API key
  -m, --model   Model to use
  -r, --role    Use a named role (system-prompt preset)
  --no-stream   Disable streaming output
  --max-tokens  Maximum tokens to generate
  --temperature Temperature for generation

lt cmd:
  --dry-run     Show command without running
  -y, --yes     Run without confirmation

lt ask:
  --image       Attach image file(s) or URL(s) for vision models
  --schema      Path to a JSON Schema; returns structured JSON output
  --rag         Augment the prompt with context from a RAG index
  --session     Reuse and extend a named session for context

lt agent:
  -y, --yes         Skip confirmation prompts for write/exec tools
  --plan            Investigate read-only and save a plan
  --from-plan       Carry out a saved plan (name or "last")
  --max-iterations  Maximum model round-trips (default 25)
  --allow-outside   Allow file access outside the working directory
  --tools           Restrict to a comma-separated subset of tools
  --mcp             Mount tools from configured MCP servers
  --rag             Expose a rag_search tool backed by an index
  --session         Reuse and extend a named session for context

lt chat:
  --agent           Enable tools in chat (agentic REPL)
  -R, --resume      Resume a previous conversation
  --session         Reuse and extend a named session for context
```

## Agent

`lt agent` runs a bounded, confirmation-gated loop where the model can read, search and write files, run shell commands, search the web and fetch URLs.

```bash
lt agent "create hello.txt with 'hi', then read it back"
lt agent --yes "list the Go files under internal and summarize them"
lt do --tools read_file,run_command "find and explain the failing test"
```

Write and command-execution tools ask for confirmation (with the same dangerous-command detection as `lt cmd`) unless `--yes` is given. File access is restricted to the working directory unless `--allow-outside` is set. Every tool call is recorded in an audit log at `~/.config/lt/agent-audit.jsonl`.

Tool calling needs a function-calling-capable endpoint (for example local Ollama models like `qwen3.5` or `gpt-oss`, or OpenAI). If the endpoint ignores the `tools` parameter, `lt` warns that no tools were called rather than letting the model pretend to act.

### Plan first

With `--plan` the agent only has read-only tools and its answer is saved as a plan.

```bash
lt agent --plan "add a --json flag to the list command"
lt plan show last
lt agent --from-plan last
```

### Undo

The state before a turn's first change is kept. `lt undo` lists the checkpoints and `lt undo restore last` goes back. Your branch, HEAD and index are never touched.

### Context and subagents

Inside a git repository the agent starts with a map of the most used definitions, sized to the model's window. Long conversations are compacted before they overflow. If your server does not report its window, set `context_window` in the config (or `LT_CONTEXT_WINDOW`). `repo_map: false` turns the map off. The nearest `AGENTS.md` is added to the agent's instructions.

The model can hand a side task to a subagent with its own fresh context, which reports back only its answer. `subagents: false` turns this off.

### Web search

Web search needs no key. Set `LT_SEARCH_URL` to use your own SearXNG server, or `LT_SEARCH_DISABLE_BING=1` to leave Bing out.

### Exit codes

`lt agent` never reports a failed run as success.

| Code | Meaning |
|------|---------|
| 3 | Retries used up |
| 4 | The model called a tool that does not exist |
| 5 | The context overflowed |
| 6 | Stopped in a loop or at the iteration limit |
| 1 | Anything else |

## Hooks

Hooks are your own commands, run before and after the agent's tool calls. They are read only from your config folder (`hooks.yaml` next to `config.yaml`), never from a project.

```yaml
pre_tool:
  - name: no-secrets
    tools: [write_file, edit_file, run_command]   # empty = every tool; globs work
    command: ["python", "/home/me/bin/guard.py"]
post_tool:
  - name: vet
    tools: [edit_file, write_file]
    command: ["go", "vet", "./..."]
    timeout_seconds: 30                           # default 10
```

The call arrives as JSON on stdin. A `pre_tool` hook that exits with 2 blocks the call and its stderr is the reason; a hook that breaks blocks too, unless it has `on_error: allow`. What a `post_tool` hook prints is added to the tool's result. A hook that guards files should name `run_command` as well, because a shell command can write any file.

## Chat with tools

`lt chat --agent` is an interactive session where each turn can use tools, with context preserved across turns.

```bash
lt chat --agent              # read/write files, run commands, fetch URLs
lt chat --agent --yes        # skip confirmations
lt chat --agent --mcp fs     # also mount an MCP server's tools
```

In the chat, `/plan` turns plan mode on, `/plan run` carries the plan out, `/plan off` leaves it, and `/undo` restores an earlier state.

## Roles

Roles are named system-prompt presets, selectable on any command with `-r` or `--role`.

```bash
lt -r code-reviewer ask "review this diff" < changes.diff
git diff | lt -r commit-message ask "write a commit message"
lt role add sql "You are a senior SQL expert. Answer with portable SQL."
```

Built-in roles are `shell`, `code-reviewer` and `commit-message`. Your own roles live in `~/.config/lt/roles/*.yaml` and override built-ins of the same name.

## Sessions

Sessions keep context across separate invocations. Pass `--session <name>` to `ask` or `agent`.

```bash
lt ask --session debug "what does errno 13 mean?"
lt ask --session debug "and how do I fix it?"   # remembers the above
lt session list
```

## Shell widget

Bind Ctrl-G to rewrite your current command line into a shell command.

```bash
# zsh (~/.zshrc)
source <(lt widget zsh)
# bash (~/.bashrc)
source <(lt widget bash)
# fish
lt widget fish | source
```

Type a partial command or a description and press **Ctrl-G**:

```text
$ list pdfs changed this week<Ctrl-G>
$ find . -name "*.pdf" -mtime -7
```

## Shell completion

```bash
# Bash
lt completion bash > /usr/local/etc/bash_completion.d/lt

# Zsh (add to ~/.zshrc)
source <(lt completion zsh)

# Fish
lt completion fish > ~/.config/fish/completions/lt.fish
```

## Inline context

Reference files and URLs directly in a prompt with `@`; they are fetched and inlined. Use `\@` for a literal `@`.

```bash
lt ask "summarize @README.md and compare to @https://example.com/spec"
```

## Retrieval (RAG)

Index local files, directories or URLs and use them as context.

```bash
lt rag add ./docs --index handbook
lt rag search "how do I configure the proxy" --index handbook
lt ask --rag handbook "what's the retry policy?"    # inlines top matches
lt agent --rag handbook "update the proxy docs"     # exposes a rag_search tool
```

Embeddings use the model set by `embedding_model` (default `nomic-embed-text`). The store is a flat file in pure Go.

## Structured output

Force JSON output that matches a schema, with a prompt-based fallback for models without native support.

```bash
lt ask --schema person.json "Jane Doe is 31 and lives in Berlin"
```

## Vision

Attach images to a prompt for models that can see them.

```bash
lt ask --image diagram.png "explain this architecture"
lt ask --image https://example.com/chart.png "what trend does this show?"
```

## MCP servers

Connect to [Model Context Protocol](https://modelcontextprotocol.io) servers and expose their tools to the agent. Configure them in `~/.config/lt/mcp.yaml`.

```yaml
servers:
  filesystem:
    command: npx
    args: ["-y", "@modelcontextprotocol/server-filesystem", "/path"]
```

```bash
lt mcp list
lt mcp tools filesystem
lt agent --mcp filesystem "organize my notes directory"
```

## Development

```bash
make deps     # download dependencies
make build    # build
make test     # run tests
./bin/lt ask "Hello"
```

## License

LlamaTerm is released under the MIT License.
