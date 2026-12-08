import { describe, expect, it } from 'vitest'
import type { ClassEntry } from './schedule'
import { normalizeDiscipline } from './schedule'
import { getAcademicYear } from './academic'
import {
  buildHoursTable,
  buildRemainingPairs,
  currentSemester,
  disciplineBaseKey,
  disciplineDisplayName,
  getSelectionRange,
  getSemesterRange,
  hoursColumnKey,
  HOURS_PER_PAIR,
} from './hours'

function entry(overrides: Partial<ClassEntry>): ClassEntry {
  const discipline = overrides.discipline ?? 'История'
  return {
    date: '2026-09-01',
    lessonNumber: 1,
    time: '08:45 - 10:05',
    discipline,
    disciplineKey: normalizeDiscipline(discipline),
    group: 'ПК-11',
    teacher: 'Иванов И. И.',
    type: 'лекция',
    location: '101',
    ...overrides,
  }
}

describe('discipline normalization', () => {
  it('merges subgroup prefixes into one discipline', () => {
    expect(disciplineBaseKey('1.Проектирование интерфейсов')).toBe(
      disciplineBaseKey('2.Проектирование интерфейсов'),
    )
    expect(disciplineBaseKey('2.ПМ.08.')).toBe(disciplineBaseKey('ПМ.08'))
  })

  it('formats short discipline codes like the spreadsheet', () => {
    expect(disciplineDisplayName('1.уп.08')).toBe('УП08')
    expect(disciplineDisplayName('2.пм.09.')).toBe('ПМ09')
    expect(disciplineDisplayName('проектирование веб-приложений')).toBe(
      'Проектирование веб-приложений',
    )
  })
})

describe('buildHoursTable', () => {
  const year = getAcademicYear(2026)

  it('builds monthly rows with two hours per pair for every group', () => {
    const table = buildHoursTable(
      [
        entry({ date: '2026-09-01', group: 'ПК-11' }),
        entry({ date: '2026-09-03', lessonNumber: 2, group: 'ПК-11' }),
        entry({ date: '2026-10-01', group: 'ПК-12' }),
      ],
      year,
    )

    expect(table.disciplines).toHaveLength(1)
    const discipline = table.disciplines[0]
    expect(discipline.name).toBe('История')
    expect(discipline.groups.map((group) => group.group)).toEqual([
      'ПК-11',
      'ПК-12',
    ])
    expect(discipline.groups[0].months).toEqual({ '2026-09': 4 })
    expect(discipline.groups[0].totalHours).toBe(4)
    expect(discipline.groups[1].months).toEqual({ '2026-10': 2 })
    expect(discipline.totalHours).toBe(6)

    // September–June are always present; empty months stay empty.
    expect(table.months).toHaveLength(10)
    expect(table.months[0]).toMatchObject({
      key: '2026-09',
      monthIndex: 8,
      totalHours: 4,
    })
    expect(table.months[1]).toMatchObject({
      key: '2026-10',
      monthIndex: 9,
      totalHours: 2,
    })
    expect(table.months[9].key).toBe('2027-06')
    expect(table.totalHours).toBe(3 * HOURS_PER_PAIR)
  })

  it('merges subgroup titles into one row but counts parallel classes', () => {
    const table = buildHoursTable(
      [
        entry({
          date: '2026-09-01',
          discipline: '1.Проектирование интерфейсов',
        }),
        entry({
          date: '2026-09-02',
          discipline: '2.Проектирование интерфейсов',
        }),
        entry({ date: '2026-09-03', discipline: 'Проектирование интерфейсов' }),
      ],
      year,
    )

    expect(table.disciplines).toHaveLength(1)
    expect(table.disciplines[0].name).toBe('Проектирование интерфейсов')
    expect(table.disciplines[0].totalHours).toBe(6)
    expect(table.months[0].totalHours).toBe(6)
  })

  it('deduplicates the same group, pair and discipline', () => {
    const table = buildHoursTable(
      [entry({ teacher: 'Иванов И. И.' }), entry({ teacher: 'Петров П. П.' })],
      year,
    )

    expect(table.disciplines[0].totalHours).toBe(2)
    expect(table.months[0].totalHours).toBe(2)
  })

  it('keeps different disciplines in the same slot separate', () => {
    const table = buildHoursTable(
      [entry({ discipline: 'История' }), entry({ discipline: 'Математика' })],
      year,
    )

    expect(table.disciplines).toHaveLength(2)
    expect(table.totalHours).toBe(4)
  })

  it('adds July only when it has classes and ignores other years', () => {
    const table = buildHoursTable(
      [
        entry({ date: '2026-09-01' }),
        entry({ date: '2027-07-01', lessonNumber: 2 }),
        entry({ date: '2027-08-01', lessonNumber: 3 }),
      ],
      year,
    )

    expect(table.months).toHaveLength(11)
    expect(table.months[10]).toMatchObject({
      key: '2027-07',
      monthIndex: 6,
      totalHours: 2,
    })
    expect(table.totalHours).toBe(4)
  })

  it('returns a group column key that the month rows can use', () => {
    const table = buildHoursTable([entry({ date: '2026-09-01' })], year)
    const key = hoursColumnKey(disciplineBaseKey('История'), 'ПК-11')

    expect(table.disciplines[0].groups[0].key).toBe(key)
    expect(table.months[0].hours[key]).toBe(2)
  })
})

describe('semester ranges', () => {
  it('covers the academic year without gaps', () => {
    expect(getSemesterRange(2026, 1)).toEqual({
      startDate: '2026-09-01',
      endDate: '2027-01-31',
    })
    expect(getSemesterRange(2026, 2)).toEqual({
      startDate: '2027-02-01',
      endDate: '2027-07-31',
    })
    expect(getSelectionRange(2026, 'all')).toEqual({
      startDate: '2026-09-01',
      endDate: '2027-07-31',
    })
  })

  it('picks the current semester', () => {
    expect(currentSemester(new Date(2026, 8, 15))).toBe(1)
    expect(currentSemester(new Date(2026, 0, 15))).toBe(1)
    expect(currentSemester(new Date(2026, 1, 1))).toBe(2)
    expect(currentSemester(new Date(2026, 6, 31))).toBe(2)
  })
})

describe('buildRemainingPairs', () => {
  const year = getAcademicYear(2026)

  it('counts scheduled pairs and splits semesters', () => {
    const table = buildRemainingPairs(
      [
        entry({ date: '2026-09-10' }),
        entry({ date: '2026-12-10', lessonNumber: 2 }),
        entry({ date: '2027-02-10', lessonNumber: 3 }),
        entry({ date: '2027-03-10', lessonNumber: 4 }),
        entry({ date: '2027-09-10', lessonNumber: 5 }),
      ],
      year,
      1,
    )

    expect(table.rows).toHaveLength(1)
    expect(table.rows[0].semesterPairs).toBe(2)
    expect(table.rows[0].yearPairs).toBe(4)
    expect(table.totalSemesterPairs).toBe(2)
    expect(table.totalYearPairs).toBe(4)
  })

  it('counts each group in its own row', () => {
    const table = buildRemainingPairs(
      [
        entry({ date: '2026-09-01', group: 'ПК-11' }),
        entry({ date: '2026-09-01', group: 'ПК-12' }),
      ],
      year,
      1,
    )

    expect(table.rows.map((row) => row.group)).toEqual(['ПК-11', 'ПК-12'])
    expect(table.rows.map((row) => row.yearPairs)).toEqual([1, 1])
    expect(table.totalYearPairs).toBe(2)
  })

  it('counts separate slots separately', () => {
    const table = buildRemainingPairs(
      [
        entry({ date: '2026-09-01', lessonNumber: 1, group: 'ПК-11' }),
        entry({ date: '2026-09-01', lessonNumber: 2, group: 'ПК-12' }),
      ],
      year,
      1,
    )

    expect(table.rows).toHaveLength(2)
    expect(table.rows.every((row) => row.yearPairs === 1)).toBe(true)
  })

  it('builds independent rows for two groups of one discipline', () => {
    const table = buildRemainingPairs(
      [
        entry({
          date: '2026-09-01',
          discipline: 'УП09',
          group: 'ИСР-31',
        }),
        entry({
          date: '2026-09-03',
          discipline: 'УП09',
          group: 'ИСР-31',
        }),
        entry({
          date: '2026-09-02',
          discipline: 'УП09',
          group: 'ИСР-32',
        }),
      ],
      year,
      1,
    )

    expect(table.rows).toHaveLength(2)
    expect(table.rows.map((row) => `${row.name} ${row.group}`)).toEqual([
      'УП09 ИСР-31',
      'УП09 ИСР-32',
    ])
    expect(table.rows[0].yearPairs).toBe(2)
    expect(table.rows[1].yearPairs).toBe(1)
  })

  it('treats both semesters as the whole academic year', () => {
    const table = buildRemainingPairs(
      [
        entry({ date: '2026-09-10' }),
        entry({ date: '2027-02-10', lessonNumber: 2 }),
      ],
      year,
      'all',
    )

    expect(table.rows[0].semesterPairs).toBe(2)
    expect(table.rows[0].yearPairs).toBe(2)
  })

  it('counts future classes too', () => {
    const table = buildRemainingPairs(
      [entry({ date: '2027-03-01', discipline: 'Математика' })],
      year,
      1,
    )

    expect(table.rows).toHaveLength(1)
    expect(table.rows[0].name).toBe('Математика')
    expect(table.rows[0].group).toBe('ПК-11')
    expect(table.rows[0].semesterPairs).toBe(0)
    expect(table.rows[0].yearPairs).toBe(1)
  })

  it('ignores classes outside the academic year', () => {
    const table = buildRemainingPairs([entry({ date: '2027-09-01' })], year, 1)

    expect(table.rows).toHaveLength(0)
  })

  it('reconciles with the hours table', () => {
    const entries = [
      entry({ date: '2026-09-01', discipline: 'УП09', group: 'ИСР-31' }),
      entry({ date: '2026-12-10', discipline: 'УП09', group: 'ИСР-31' }),
    ]
    const matrix = buildHoursTable(entries, year)
    const remaining = buildRemainingPairs(entries, year, 1)

    const group = matrix.disciplines[0].groups[0]
    expect(group.totalHours / HOURS_PER_PAIR).toBe(remaining.rows[0].yearPairs)
  })
})
