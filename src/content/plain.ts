import { sections, source } from './docs'
import { RELEASES } from './install'
import { pages, urlOf, SITE } from './pages'
import { REPO, VERSION } from './site'

// Files for readers that are not browsers. All of them come from the text and data the
// pages use, so there is nothing to keep up to date here.
const docs = urlOf(pages.docs)
const origin = `This is the text of ${docs} for LlamaTerm ${VERSION}.`

const intro = `# LlamaTerm

> ${pages.home.description}

LlamaTerm is one Go binary, \`lt\`, for Windows, macOS and Linux, released under the MIT License. This describes version ${VERSION}.`

/** See llmstxt.org. */
const overview = `${intro}

## Documentation

- [Complete documentation as Markdown](${SITE}docs.md): everything below in one file
${sections
  .filter((section) => section.depth === 2)
  .map((section) => `- [${section.title}](${docs}#${section.id})`)
  .join('\n')}

## Project

- [About](${urlOf(pages.about)}): ${pages.about.description}
- [Download](${RELEASES}): release ${VERSION}
- [Source](${REPO})
- [Issues](${REPO}/issues)
`

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Object.values(pages)
  .map((page) => `  <url><loc>${urlOf(page)}</loc></url>`)
  .join('\n')}
</urlset>
`

export const files: Record<string, string> = {
  'docs.md': `# LlamaTerm documentation\n\n${origin}\n\n${source.trim()}\n`,
  'llms.txt': overview,
  'llms-full.txt': `${intro}\n\n${origin}\n\n${source.trim()}\n`,
  'sitemap.xml': sitemap,
}
