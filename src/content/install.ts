// Commands verified against the v2.1.0 release assets and README.
export const RELEASES = 'https://github.com/adammpkins/llama-terminal-completion/releases/tag/v2.1.0'
const DOWNLOAD = 'https://github.com/adammpkins/llama-terminal-completion/releases/download/v2.1.0'
const SCRIPT = 'curl -sSL https://raw.githubusercontent.com/adammpkins/llama-terminal-completion/main/install.sh | bash'

export type Os = 'windows' | 'macos' | 'linux'

export const installs: { os: Os; label: string; command: string; note: string }[] = [
  {
    os: 'windows',
    label: 'Windows',
    command: `Invoke-WebRequest ${DOWNLOAD}/llama-terminal-completion_2.1.0_windows_amd64.zip -OutFile lt.zip\nExpand-Archive lt.zip -DestinationPath lt\n.\\lt\\lt.exe version`,
    note: 'PowerShell, 64-bit Intel or AMD. Then put the lt folder on your PATH.',
  },
  {
    os: 'macos',
    label: 'macOS',
    command: SCRIPT,
    note: 'Builds from source, so it needs Go, git and make. Or download the binary for your Mac.',
  },
  {
    os: 'linux',
    label: 'Linux',
    command: SCRIPT,
    note: 'Builds from source, so it needs Go, git and make. Or download the binary for your machine.',
  },
]
