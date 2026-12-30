import { RELEASES } from './install'
import { REPO, VERSION } from './site'

// What search engines, link previews and assistants are told about each page. The build
// writes it into the page's file; src/head.ts keeps it right while people move around.
export const SITE = 'https://adammpkins.github.io/llamaterm/'

export interface Page {
  /** Folders on GitHub Pages: without the slash it redirects. */
  path: string
  title: string
  description: string
  /** The name in the path of links to it. */
  crumb?: string
  type?: 'TechArticle' | 'AboutPage'
}

export const pages = {
  home: {
    path: '/',
    title: 'LlamaTerm: AI assistant in your terminal',
    description:
      'LlamaTerm (lt) is an AI assistant in your terminal. Ask questions, write shell commands and run agent tasks with Ollama or any OpenAI-compatible API.',
  },
  docs: {
    path: '/docs/',
    title: 'LlamaTerm docs: installation, setup and commands',
    description:
      'How to install LlamaTerm on Windows, macOS and Linux, connect it to Ollama or another OpenAI-compatible API, and use every lt command.',
    crumb: 'Docs',
    type: 'TechArticle',
  },
  about: {
    path: '/about/',
    title: 'About LlamaTerm, an open source terminal assistant',
    description:
      'What LlamaTerm is, where your prompts go, and how it asks before it runs a command. Open source under the MIT License, in terminals since August 2023.',
    crumb: 'About',
    type: 'AboutPage',
  },
} satisfies Record<string, Page>

export type PageName = keyof typeof pages
export const isPage = (name: unknown): name is PageName => typeof name === 'string' && name in pages

export const urlOf = (page: Page) => SITE + page.path.slice(1)

/** Drawn by scripts/share-card.mjs. A new picture needs a new name: previews are cached for long. */
export const SHARE_CARD = {
  file: 'share-card.jpg',
  width: 1200,
  height: 630,
  type: 'image/jpeg',
  alt: 'LlamaTerm, AI assistant in your terminal: a calm llama in violet waves at dusk, beside a terminal where lt cmd suggests a command and asks before running it',
}

const author = { '@type': 'Person', name: 'Adam Perkins', url: 'https://github.com/adammpkins' }
const license = `${REPO}/blob/main/LICENSE`

const website = { '@type': 'WebSite', '@id': `${SITE}#website`, name: 'LlamaTerm', url: SITE, inLanguage: 'en', about: { '@id': `${SITE}#software` } }

const software = {
  '@type': 'SoftwareApplication',
  '@id': `${SITE}#software`,
  name: 'LlamaTerm',
  alternateName: 'lt',
  description: pages.home.description,
  url: SITE,
  image: `${SITE}icon-512.png`,
  applicationCategory: 'DeveloperApplication',
  operatingSystem: 'Windows, macOS, Linux',
  softwareVersion: VERSION,
  downloadUrl: RELEASES,
  softwareHelp: { '@type': 'CreativeWork', url: urlOf(pages.docs) },
  license,
  isAccessibleForFree: true,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  author,
  sameAs: REPO,
}

const source = {
  '@type': 'SoftwareSourceCode',
  '@id': `${SITE}#source`,
  name: 'LlamaTerm',
  codeRepository: REPO,
  programmingLanguage: 'Go',
  license,
  author,
  targetProduct: { '@id': `${SITE}#software` },
}

/** schema.org: only what the site itself says. */
function structuredData(page: Page) {
  const graph: object[] = [website, software]
  if (!page.type) graph.push(source)
  else {
    const url = urlOf(page)
    graph.push(
      {
        '@type': page.type,
        '@id': `${url}#page`,
        url,
        name: page.title,
        ...(page.type === 'TechArticle' ? { headline: page.title, image: SITE + SHARE_CARD.file, author } : {}),
        description: page.description,
        inLanguage: 'en',
        isPartOf: { '@id': `${SITE}#website` },
        about: { '@id': `${SITE}#software` },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${url}#path`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'LlamaTerm', item: SITE },
          { '@type': 'ListItem', position: 2, name: page.crumb, item: url },
        ],
      },
    )
  }
  return { '@context': 'https://schema.org', '@graph': graph }
}

export interface Tag {
  tag: 'title' | 'meta' | 'link' | 'script'
  attrs?: Record<string, string>
  text?: string
}

const meta = (name: string, content: string): Tag => ({ tag: 'meta', attrs: { name, content } })
const og = (property: string, content: string | number): Tag => ({ tag: 'meta', attrs: { property: `og:${property}`, content: String(content) } })
const alternate = (type: string, title: string, file: string): Tag => ({ tag: 'link', attrs: { rel: 'alternate', type, title, href: SITE + file } })

/** Everything in the head that differs between pages; without a name, the missing page. */
export function headOf(name?: PageName): Tag[] {
  if (!name) return [{ tag: 'title', text: 'Page not found · LlamaTerm' }, meta('robots', 'noindex')]
  const page: Page = pages[name]
  const url = urlOf(page)
  const image = SITE + SHARE_CARD.file
  return [
    { tag: 'title', text: page.title },
    meta('description', page.description),
    meta('robots', 'max-image-preview:large'),
    { tag: 'link', attrs: { rel: 'canonical', href: url } },
    alternate('text/plain', 'Overview for language models', 'llms.txt'),
    ...(name === 'docs' ? [alternate('text/markdown', 'The documentation as Markdown', 'docs.md')] : []),
    og('type', page.type === 'TechArticle' ? 'article' : 'website'),
    og('site_name', 'LlamaTerm'),
    og('url', url),
    og('title', page.title),
    og('description', page.description),
    og('image', image),
    og('image:type', SHARE_CARD.type),
    og('image:width', SHARE_CARD.width),
    og('image:height', SHARE_CARD.height),
    og('image:alt', SHARE_CARD.alt),
    meta('twitter:card', 'summary_large_image'),
    meta('twitter:title', page.title),
    meta('twitter:description', page.description),
    meta('twitter:image', image),
    meta('twitter:image:alt', SHARE_CARD.alt),
    // "<" could end the script early.
    { tag: 'script', attrs: { type: 'application/ld+json' }, text: JSON.stringify(structuredData(page)).replaceAll('<', '\\u003c') },
  ]
}
