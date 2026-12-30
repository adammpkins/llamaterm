import { marked, type Token, type Tokens } from 'marked'
import raw from './docs.md?raw'
import { VERSION } from './site'

export const source = raw.replaceAll('{{version}}', VERSION).replace(/\r\n/g, '\n')

export type Block = { kind: 'html'; html: string } | { kind: 'code'; code: string; lang: string }

export interface Section {
  id: string
  title: string
  depth: number
  blocks: Block[]
  text: string
}

export const slug = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

function toBlock(token: Token, title: string): Block {
  if (token.type === 'code') {
    const code = token as Tokens.Code
    return { kind: 'code', code: code.text, lang: code.lang ?? '' }
  }
  // The source is our own file, so its HTML needs no sanitising.
  const html = marked
    .parser([token])
    .replace('<table>', `<div class="table-wrap" tabindex="0" role="region" aria-label="${title} table"><table>`)
    .replace('</table>', '</table></div>')
  return { kind: 'html', html }
}

export const sections: Section[] = []

for (const token of marked.lexer(source)) {
  if (token.type === 'heading') {
    const heading = token as Tokens.Heading
    sections.push({ id: slug(heading.text), title: heading.text, depth: heading.depth, blocks: [], text: '' })
    continue
  }
  if (token.type === 'space') continue
  const section = sections[sections.length - 1]
  section.blocks.push(toBlock(token, section.title))
  section.text += ` ${token.raw.replace(/```\w*|[`*|#]|\]\([^)]*\)|\[|-{3,}/g, ' ').replace(/\s+/g, ' ')}`
}

export interface Result {
  id: string
  title: string
  snippet: string
}

/** Every word must appear; title matches come first. */
export function search(query: string): Result[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  return sections
    .filter((section) => {
      const haystack = `${section.title} ${section.text}`.toLowerCase()
      return words.every((word) => haystack.includes(word))
    })
    .map((section) => {
      const at = words.length ? Math.max(0, section.text.toLowerCase().indexOf(words[0]) - 30) : 0
      return {
        id: section.id,
        title: section.title,
        snippet: `${at > 0 ? '…' : ''}${section.text.slice(at, at + 90).trim()}…`,
        inTitle: words.every((word) => section.title.toLowerCase().includes(word)),
      }
    })
    .sort((a, b) => Number(b.inTitle) - Number(a.inTitle))
}
