import type { ClassEntry } from './schedule'
import { normalizeDiscipline } from './schedule'
import { isDateInAcademicYear, type AcademicYear } from './academic'
import { capitalize } from './format'

/**
 * One academic pair is accounted as two academic hours. This is the rule the
 * college uses in the "Учет часов" spreadsheet and it matches the API data.
 */
export const HOURS_PER_PAIR = 2

export type Semester = 1 | 2
export type SemesterSelection = Semester | 'all'

const SUBGROUP_PREFIX = /^\d+\.\s*/

function disciplineBaseTitle(title: string): string {
  return title
    .replace(SUBGROUP_PREFIX, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.\s]+$/, '')
}

/**
 * Stable key for a discipline row. Subgroup titles such as "1.История" and
 * "2.История" describe the same discipline and must share a row.
 */
export function disciplineBaseKey(title: string): string {
  return normalizeDiscipline(disciplineBaseTitle(title))
}

/**
 * Human readable discipline label. Short codes from the schedule
 * ("уп.08", "пм.09") become "УП08", "ПМ09"; other titles are capitalized.
 */
export function disciplineDisplayName(title: string): string {
  const base = disciplineBaseTitle(title)
  const code = /^(уп|пп|пм)\.?\s*(\d+)$/i.exec(base)
  if (code) return `${code[1].toUpperCase()}${code[2].padStart(2, '0')}`
  return capitalize(base)
}

export function hoursColumnKey(disciplineKey: string, group: string): string {
  return `${disciplineKey}\u0001${group}`
}

function monthKey(year: number, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`
}

const ACADEMIC_MONTHS: { yearOffset: 0 | 1; monthIndex: number }[] = [
  { yearOffset: 0, monthIndex: 8 },
  { yearOffset: 0, monthIndex: 9 },
  { yearOffset: 0, monthIndex: 10 },
  { yearOffset: 0, monthIndex: 11 },
  { yearOffset: 1, monthIndex: 0 },
  { yearOffset: 1, monthIndex: 1 },
  { yearOffset: 1, monthIndex: 2 },
  { yearOffset: 1, monthIndex: 3 },
  { yearOffset: 1, monthIndex: 4 },
  { yearOffset: 1, monthIndex: 5 },
  { yearOffset: 1, monthIndex: 6 },
]

export interface HoursMonthRow {
  key: string
  year: number
  monthIndex: number
  hours: Record<string, number>
  totalHours: number
}

export interface HoursGroupColumn {
  key: string
  group: string
  months: Record<string, number>
  totalHours: number
}

export interface HoursDisciplineColumn {
  key: string
  name: string
  groups: HoursGroupColumn[]
  totalHours: number
}

export interface MonthlyHoursTable {
  disciplines: HoursDisciplineColumn[]
  months: HoursMonthRow[]
  totalHours: number
}

/**
 * Monthly hours per discipline and group, with an annual total. Mirrors the
 * "Учет часов" spreadsheet: months are rows, discipline + group pairs are
 * columns, and the last column is the monthly total.
 *
 * Cells count the original discipline title, so parallel subgroup classes are
 * counted separately, while duplicate items for the same group in the same pair
 * are counted once.
 */
export function buildHoursTable(
  entries: ClassEntry[],
  year: AcademicYear,
): MonthlyHoursTable {
  const seen = new Set<string>()
  const disciplinesByKey = new Map<
    string,
    {
      key: string
      name: string
      groups: Map<
        string,
        { key: string; group: string; months: Record<string, number> }
      >
    }
  >()

  for (const entry of entries) {
    if (!isDateInAcademicYear(entry.date, year)) continue
    const key = disciplineBaseKey(entry.discipline)
    if (!key || !entry.group) continue

    const occurrence = `${entry.date}\u0001${entry.lessonNumber}\u0001${entry.disciplineKey}\u0001${entry.group}`
    if (seen.has(occurrence)) continue
    seen.add(occurrence)

    let discipline = disciplinesByKey.get(key)
    if (!discipline) {
      discipline = {
        key,
        name: disciplineDisplayName(entry.discipline),
        groups: new Map(),
      }
      disciplinesByKey.set(key, discipline)
    }

    const columnKey = hoursColumnKey(key, entry.group)
    let group = discipline.groups.get(columnKey)
    if (!group) {
      group = { key: columnKey, group: entry.group, months: {} }
      discipline.groups.set(columnKey, group)
    }

    const entryMonthKey = entry.date.slice(0, 7)
    group.months[entryMonthKey] =
      (group.months[entryMonthKey] ?? 0) + HOURS_PER_PAIR
  }

  const disciplines: HoursDisciplineColumn[] = [...disciplinesByKey.values()]
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name, 'ru') || a.key.localeCompare(b.key),
    )
    .map((discipline) => {
      const groups = [...discipline.groups.values()]
        .sort((a, b) => a.group.localeCompare(b.group, 'ru'))
        .map((group) => ({
          key: group.key,
          group: group.group,
          months: group.months,
          totalHours: Object.values(group.months).reduce(
            (sum, value) => sum + value,
            0,
          ),
        }))

      return {
        key: discipline.key,
        name: discipline.name,
        groups,
        totalHours: groups.reduce((sum, group) => sum + group.totalHours, 0),
      }
    })

  const months: HoursMonthRow[] = []
  for (const { yearOffset, monthIndex } of ACADEMIC_MONTHS) {
    const monthYear = year.startYear + yearOffset
    const key = monthKey(monthYear, monthIndex)
    const hours: Record<string, number> = {}
    let totalHours = 0

    for (const discipline of disciplines) {
      for (const group of discipline.groups) {
        const value = group.months[key] ?? 0
        if (value > 0) {
          hours[group.key] = value
          totalHours += value
        }
      }
    }

    // September–June are always shown like in the spreadsheet. July is only
    // shown when it actually has classes.
    if (monthIndex === 6 && totalHours === 0) continue

    months.push({ key, year: monthYear, monthIndex, hours, totalHours })
  }

  return {
    disciplines,
    months,
    totalHours: disciplines.reduce(
      (sum, discipline) => sum + discipline.totalHours,
      0,
    ),
  }
}

export interface SemesterRange {
  startDate: string
  endDate: string
}

/**
 * The academic year is split into two semesters that cover it fully:
 * September 1 – January 31 and February 1 – July 31.
 */
export function getSemesterRange(
  startYear: number,
  semester: Semester,
): SemesterRange {
  return semester === 1
    ? {
        startDate: `${startYear}-09-01`,
        endDate: `${startYear + 1}-01-31`,
      }
    : {
        startDate: `${startYear + 1}-02-01`,
        endDate: `${startYear + 1}-07-31`,
      }
}

export function getSelectionRange(
  startYear: number,
  selection: SemesterSelection,
): SemesterRange {
  return selection === 'all'
    ? {
        startDate: `${startYear}-09-01`,
        endDate: `${startYear + 1}-07-31`,
      }
    : getSemesterRange(startYear, selection)
}

export function currentSemester(now = new Date()): Semester {
  const month = now.getMonth()
  return month >= 1 && month <= 6 ? 2 : 1
}

export interface RemainingPairsRow {
  key: string
  disciplineKey: string
  name: string
  group: string
  semesterPairs: number
  yearPairs: number
}

export interface RemainingPairsTable {
  rows: RemainingPairsRow[]
  totalSemesterPairs: number
  totalYearPairs: number
}

/**
 * Pairs that have already happened (before `today`) per discipline + group.
 * Rows mirror the columns of the hours table, so "УП09" with two groups
 * produces two independent rows.
 */
export function buildRemainingPairs(
  entries: ClassEntry[],
  year: AcademicYear,
  selection: SemesterSelection,
  today: string,
): RemainingPairsTable {
  const selectionRange = getSelectionRange(year.startYear, selection)
  const rowsByKey = new Map<string, RemainingPairsRow>()
  const seen = new Set<string>()

  for (const entry of entries) {
    if (!isDateInAcademicYear(entry.date, year)) continue
    const disciplineKey = disciplineBaseKey(entry.discipline)
    if (!disciplineKey || !entry.group) continue

    const key = hoursColumnKey(disciplineKey, entry.group)
    let row = rowsByKey.get(key)
    if (!row) {
      row = {
        key,
        disciplineKey,
        name: disciplineDisplayName(entry.discipline),
        group: entry.group,
        semesterPairs: 0,
        yearPairs: 0,
      }
      rowsByKey.set(key, row)
    }

    if (entry.date >= today) continue

    const occurrence = `${entry.date}\u0001${entry.lessonNumber}\u0001${entry.disciplineKey}\u0001${entry.group}`
    if (seen.has(occurrence)) continue
    seen.add(occurrence)

    row.yearPairs += 1
    if (
      entry.date >= selectionRange.startDate &&
      entry.date <= selectionRange.endDate
    ) {
      row.semesterPairs += 1
    }
  }

  const rows = [...rowsByKey.values()].sort(
    (a, b) =>
      a.name.localeCompare(b.name, 'ru') ||
      a.group.localeCompare(b.group, 'ru') ||
      a.disciplineKey.localeCompare(b.disciplineKey),
  )

  return {
    rows,
    totalSemesterPairs: rows.reduce((sum, row) => sum + row.semesterPairs, 0),
    totalYearPairs: rows.reduce((sum, row) => sum + row.yearPairs, 0),
  }
}
