/** A time token in milliseconds. The minifier may write 1500ms as 1.5s. */
export function cssTime(element: Element, token: string, fallback: number) {
  const value = getComputedStyle(element).getPropertyValue(token).trim()
  const number = parseFloat(value)
  if (Number.isNaN(number)) return fallback
  return value.endsWith('ms') ? number : number * 1000
}
