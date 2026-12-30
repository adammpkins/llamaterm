import { REPO, VERSION } from './site'

// Asset names verified against the v2.5.0 release.
export const RELEASES = `${REPO}/releases/tag/v${VERSION}`
const DOWNLOAD = `${REPO}/releases/download/v${VERSION}`
const ASSET = `llama-terminal-completion_${VERSION}`

export type Os = 'windows' | 'macos' | 'linux'

export interface Install {
  os: Os
  label: string
  arches: { id: string; label: string; command: string }[]
  note: string
}

const windows = (arch: string) =>
  `$r = "${DOWNLOAD}"\nInvoke-WebRequest "$r/${ASSET}_windows_${arch}.zip" -OutFile lt.zip\nExpand-Archive lt.zip -DestinationPath lt\n.\\lt\\bin\\lt.exe version`

const unix = (system: string, arch: string) =>
  `r=${DOWNLOAD}\nmkdir -p lt && curl -fsSL "$r/${ASSET}_${system}_${arch}.tar.gz" | tar -xzf - -C lt\n./lt/bin/lt version`

export const installs: Install[] = [
  {
    os: 'windows',
    label: 'Windows',
    arches: [
      { id: 'amd64', label: 'Intel or AMD', command: windows('amd64') },
      { id: 'arm64', label: 'ARM64', command: windows('arm64') },
    ],
    note: 'Run in PowerShell, put the lt\\bin folder on your PATH, then run lt setup.',
  },
  {
    os: 'macos',
    label: 'macOS',
    arches: [
      { id: 'arm64', label: 'Apple silicon', command: unix('darwin', 'arm64') },
      { id: 'amd64', label: 'Intel', command: unix('darwin', 'amd64') },
    ],
    note: 'Then put the lt/bin folder on your PATH and run lt setup.',
  },
  {
    os: 'linux',
    label: 'Linux',
    arches: [
      { id: 'amd64', label: 'Intel or AMD', command: unix('linux', 'amd64') },
      { id: 'arm64', label: 'ARM64', command: unix('linux', 'arm64') },
    ],
    note: 'Then put the lt/bin folder on your PATH and run lt setup.',
  },
]
