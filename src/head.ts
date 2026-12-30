import { headOf, type PageName } from './content/pages'

/** Puts a page's own tags into the head, in place of those of the page before. */
export function showHead(name?: PageName) {
  document.head.querySelectorAll('title, [data-page-head]').forEach((element) => element.remove())
  for (const { tag, attrs, text } of headOf(name)) {
    const element = document.createElement(tag)
    for (const [key, value] of Object.entries({ ...attrs, 'data-page-head': '' })) element.setAttribute(key, value)
    if (text) element.textContent = text
    document.head.append(element)
  }
}
