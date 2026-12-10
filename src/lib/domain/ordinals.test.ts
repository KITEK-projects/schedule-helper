import { describe, expect, it } from 'vitest'
import type { ClassEntry } from './schedule'
import { normalizeDiscipline } from './schedule'
import {
  buildOrdinalIndex,
  formatOrdinalNumbers,
  getEntryOrdinals,
  getOrdinal,
  getSequence,
} from './ordinals'

function entry(
  date: string,
  lessonNumber: number,
  discipline: string,
  group: string,
  teacher: string,
  time = '08:45 - 10:05',
): ClassEntry {
  return {
    date,
    lessonNumber,
    time,
    discipline,
    disciplineKey: normalizeDiscipline(discipline),
    group,
    teacher,
    type: '',
    location: '',
  }
}

describe('discipline ordinals', () => {
  it('keeps independent counters per group and teacher', () => {
    const index = buildOrdinalIndex([
      entry('2026-09-01', 1, 'История', 'ПК-11', 'Иванов'),
      entry('2026-09-03', 2, 'История', 'ПК-11', 'Иванов'),
      entry('2026-09-01', 2, 'История', 'ПК-12', 'Петров'),
    ])

    expect(
      getOrdinal(index, '2026-09-01', 1, 'история', 'ПК-11', 'Иванов'),
    ).toBe(1)
    expect(
      getOrdinal(index, '2026-09-03', 2, 'история', 'ПК-11', 'Иванов'),
    ).toBe(2)
    expect(
      getOrdinal(index, '2026-09-01', 2, 'история', 'ПК-12', 'Петров'),
    ).toBe(1)
    expect(getSequence(index, 'история', 'ПК-11', 'Иванов')?.total).toBe(2)
    expect(getSequence(index, 'история', 'ПК-12', 'Петров')?.total).toBe(1)
  })

  it('keeps independent counters for two teachers in the same group', () => {
    const index = buildOrdinalIndex([
      entry('2026-09-01', 1, 'История', 'ПК-11', 'Иванов'),
      entry('2026-09-02', 1, 'История', 'ПК-11', 'Петров'),
      entry('2026-09-03', 1, 'История', 'ПК-11', 'Иванов'),
      entry('2026-09-04', 1, 'История', 'ПК-11', 'Петров'),
    ])

    expect(
      getOrdinal(index, '2026-09-01', 1, 'история', 'ПК-11', 'Иванов'),
    ).toBe(1)
    expect(
      getOrdinal(index, '2026-09-03', 1, 'история', 'ПК-11', 'Иванов'),
    ).toBe(2)
    expect(
      getOrdinal(index, '2026-09-02', 1, 'история', 'ПК-11', 'Петров'),
    ).toBe(1)
    expect(
      getOrdinal(index, '2026-09-04', 1, 'история', 'ПК-11', 'Петров'),
    ).toBe(2)
    expect(getSequence(index, 'история', 'ПК-11', 'Иванов')?.total).toBe(2)
    expect(getSequence(index, 'история', 'ПК-11', 'Петров')?.total).toBe(2)
  })

  it('counts a shared slot once for each teacher', () => {
    const index = buildOrdinalIndex([
      entry('2026-09-01', 1, 'История', 'ПК-11', 'Иванов'),
      entry('2026-09-01', 1, 'История', 'ПК-11', 'Петров'),
      entry('2026-09-08', 1, 'История', 'ПК-11', 'Иванов'),
      entry('2026-09-08', 1, 'История', 'ПК-11', 'Петров'),
    ])

    expect(
      getOrdinal(index, '2026-09-01', 1, 'история', 'ПК-11', 'Иванов'),
    ).toBe(1)
    expect(
      getOrdinal(index, '2026-09-01', 1, 'история', 'ПК-11', 'Петров'),
    ).toBe(1)
    expect(
      getOrdinal(index, '2026-09-08', 1, 'история', 'ПК-11', 'Иванов'),
    ).toBe(2)
    expect(
      getOrdinal(index, '2026-09-08', 1, 'история', 'ПК-11', 'Петров'),
    ).toBe(2)
    expect(getSequence(index, 'история', 'ПК-11', 'Иванов')?.total).toBe(2)
    expect(getSequence(index, 'история', 'ПК-11', 'Петров')?.total).toBe(2)
  })

  it('starts each teacher at 1 in different slots', () => {
    const index = buildOrdinalIndex([
      entry('2026-09-01', 1, 'История', 'ПК-11', 'Иванов'),
      entry('2026-09-01', 2, 'История', 'ПК-11', 'Петров'),
    ])

    expect(
      getOrdinal(index, '2026-09-01', 1, 'история', 'ПК-11', 'Иванов'),
    ).toBe(1)
    expect(
      getOrdinal(index, '2026-09-01', 2, 'история', 'ПК-11', 'Петров'),
    ).toBe(1)
  })

  it('counts a double pair as two classes', () => {
    const index = buildOrdinalIndex([
      entry('2026-09-01', 1, 'Математика', 'ПК-11', 'Иванов'),
      entry('2026-09-01', 2, 'Математика', 'ПК-11', 'Иванов'),
    ])

    expect(
      getOrdinal(index, '2026-09-01', 1, 'математика', 'ПК-11', 'Иванов'),
    ).toBe(1)
    expect(
      getOrdinal(index, '2026-09-01', 2, 'математика', 'ПК-11', 'Иванов'),
    ).toBe(2)
  })

  it('deduplicates duplicate items in one slot', () => {
    const index = buildOrdinalIndex([
      entry('2026-09-01', 1, 'История', 'ПК-11', 'Иванов'),
      entry('2026-09-01', 1, 'История', 'ПК-11', 'Иванов'),
    ])

    expect(getSequence(index, 'история', 'ПК-11', 'Иванов')?.total).toBe(1)
  })

  it('normalizes discipline titles for the sequence key', () => {
    const index = buildOrdinalIndex([
      entry('2026-09-01', 1, '  История  ', 'ПК-11', 'Иванов'),
      entry('2026-09-02', 1, 'история', 'ПК-11', 'Иванов'),
    ])

    expect(getSequence(index, 'история', 'ПК-11', 'Иванов')?.total).toBe(2)
    expect(
      getOrdinal(index, '2026-09-02', 1, 'история', 'ПК-11', 'Иванов'),
    ).toBe(2)
  })

  it('does not let another teacher shift the sequence', () => {
    const prior = [
      entry('2026-09-01', 1, '1.уп.09', 'ИСР-32', 'Кутиков'),
      entry('2026-09-01', 2, '1.уп.09', 'ИСР-32', 'Кутиков'),
      entry('2026-09-01', 3, '1.уп.09', 'ИСР-32', 'Кутиков'),
      entry('2026-09-02', 1, '1.уп.09', 'ИСР-32', 'Кутиков'),
      entry('2026-09-02', 2, '1.уп.09', 'ИСР-32', 'Кутиков'),
      entry('2026-09-02', 3, '1.уп.09', 'ИСР-32', 'Кутиков'),
      entry('2026-09-03', 1, '1.уп.09', 'ИСР-32', 'Кутиков'),
      entry('2026-09-03', 2, '1.уп.09', 'ИСР-32', 'Кутиков'),
      entry('2026-09-03', 3, '1.уп.09', 'ИСР-32', 'Кутиков'),
    ]
    const index = buildOrdinalIndex([
      ...prior,
      entry('2026-09-04', 1, '1.уп.09', 'ИСР-32', 'Кузьмина'),
      entry('2026-09-07', 1, '1.уп.09', 'ИСР-32', 'Кутиков'),
    ])

    expect(
      getOrdinal(index, '2026-09-04', 1, '1.уп.09', 'ИСР-32', 'Кузьмина'),
    ).toBe(1)
    expect(
      getOrdinal(index, '2026-09-07', 1, '1.уп.09', 'ИСР-32', 'Кутиков'),
    ).toBe(10)
    expect(getSequence(index, '1.уп.09', 'ИСР-32', 'Кутиков')?.total).toBe(10)
  })

  it('reports ordinals for every teacher in a display entry', () => {
    const index = buildOrdinalIndex([
      entry('2026-09-02', 1, 'История', 'ПК-11', 'Иванов'),
      entry('2026-09-01', 1, 'История', 'ПК-11', 'Петров'),
      entry('2026-09-02', 1, 'История', 'ПК-11', 'Петров'),
    ])

    const infos = getEntryOrdinals(index, {
      date: '2026-09-02',
      lessonNumber: 1,
      disciplineKey: 'история',
      group: 'ПК-11',
      teachers: ['Иванов', 'Петров'],
    })

    expect(infos).toEqual([
      { teacher: 'Иванов', ordinal: 1 },
      { teacher: 'Петров', ordinal: 2 },
    ])
    expect(formatOrdinalNumbers(infos)).toBe('1/2')
    expect(
      formatOrdinalNumbers([
        { teacher: 'Иванов', ordinal: 1 },
        { teacher: 'Петров', ordinal: 1 },
        { teacher: 'Сидоров', ordinal: 2 },
      ]),
    ).toBe('1/2')
    expect(formatOrdinalNumbers([])).toBeUndefined()
  })
})
