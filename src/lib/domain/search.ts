export interface HighlightSegment {
  text: string
  match: boolean
}

export function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/\s+/g, ' ')
    .trim()
}

export function rankByName<T extends { name: string }>(
  items: T[],
  query: string,
  limit = 50,
): T[] {
  const normalizedQuery = normalizeSearch(query)
  if (!normalizedQuery) return items.slice(0, limit)

  return items
    .map((item) => {
      const name = normalizeSearch(item.name)
      let score = 99
      if (name === normalizedQuery) score = 0
      else if (name.startsWith(normalizedQuery)) score = 1
      else if (
        name
          .split(' ')
          .some((part) => part.startsWith(normalizedQuery))
      ) {
        score = 2
      } else if (name.includes(normalizedQuery)) {
        score = 3
      }
      return { item, score }
    })
    .filter(({ score }) => score < 99)
    .sort(
      (a, b) =>
        a.score - b.score || a.item.name.localeCompare(b.item.name, 'ru'),
    )
    .slice(0, limit)
    .map(({ item }) => item)
}

export function highlightSegments(
  text: string,
  query: string,
): HighlightSegment[] {
  const needle = query.trim()
  if (!needle) return [{ text, match: false }]

  const haystack = text.toLowerCase()
  const normalizedNeedle = needle.toLowerCase()
  const index = haystack.indexOf(normalizedNeedle)
  if (index === -1) return [{ text, match: false }]

  const before = text.slice(0, index)
  const match = text.slice(index, index + needle.length)
  const after = text.slice(index + needle.length)
  const segments: HighlightSegment[] = []
  if (before) segments.push({ text: before, match: false })
  segments.push({ text: match, match: true })
  if (after) segments.push({ text: after, match: false })
  return segments
}
