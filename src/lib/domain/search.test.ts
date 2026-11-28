import { describe, expect, it } from 'vitest'
import {
  highlightSegments,
  normalizeSearch,
  rankByName,
} from './search'

describe('search', () => {
  it('normalizes case, ё and whitespace', () => {
    expect(normalizeSearch('  Пётр   Иванов ')).toBe('петр иванов')
  })

  it('ranks exact, prefix, word-prefix and substring matches', () => {
    const items = [
      { name: 'Иванов И. И.' },
      { name: 'Петров П. П.' },
      { name: 'Иванова А. А.' },
      { name: 'Сидоров С. С.' },
    ]

    expect(rankByName(items, 'Иванов И. И.').map((item) => item.name)).toEqual([
      'Иванов И. И.',
    ])
    expect(rankByName(items, 'Иванов').map((item) => item.name)).toEqual([
      'Иванов И. И.',
      'Иванова А. А.',
    ])
    expect(rankByName(items, 'иван').map((item) => item.name)).toEqual([
      'Иванов И. И.',
      'Иванова А. А.',
    ])
    expect(rankByName(items, 'петров').map((item) => item.name)).toEqual([
      'Петров П. П.',
    ])
  })

  it('highlights the first match safely', () => {
    expect(highlightSegments('Иванов И. И.', 'иван')).toEqual([
      { text: 'Иван', match: true },
      { text: 'ов И. И.', match: false },
    ])
    expect(highlightSegments('ПК-11', '(')).toEqual([
      { text: 'ПК-11', match: false },
    ])
  })
})
