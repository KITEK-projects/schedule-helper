import type { ScheduleResponse } from '../api/types'
import { isDateInAcademicYear, isSameMonth, type AcademicYear } from './academic'

export type ClientKind = 'group' | 'teacher'

export interface Client {
  name: string
  kind: ClientKind
}

export interface ClassEntry {
  date: string
  lessonNumber: number
  time: string
  discipline: string
  disciplineKey: string
  group: string
  teacher: string
  type: string
  location: string
}

export interface DisplayEntry {
  key: string
  date: string
  lessonNumber: number
  time: string
  discipline: string
  disciplineKey: string
  group: string
  teachers: string[]
  types: string[]
  locations: string[]
}

export interface SubjectSummary {
  key: string
  name: string
  count: number
}

export interface GroupSummary {
  name: string
  count: number
}

export interface DisciplineGroup {
  name: string
  type: string
  location: string
  teacher: string
}

export interface DisciplineRow {
  key: string
  date: string
  lessonNumber: number
  time: string
  discipline: string
  disciplineKey: string
  groups: DisciplineGroup[]
}

export function normalizeDiscipline(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase()
}

export function flattenEntries(
  response: ScheduleResponse,
  kind: ClientKind,
): ClassEntry[] {
  const clientName = response.client_name
  const entries: ClassEntry[] = []

  for (const day of response.schedules ?? []) {
    for (const lesson of day.lessons ?? []) {
      for (const item of lesson.items ?? []) {
        const discipline = item.title?.trim() ?? ''
        const disciplineKey = normalizeDiscipline(discipline)
        if (!disciplineKey) continue

        const partner = item.partner?.trim() ?? ''
        entries.push({
          date: day.date,
          lessonNumber: lesson.number,
          time: lesson.time ?? '',
          discipline,
          disciplineKey,
          group: kind === 'group' ? clientName : partner,
          teacher: kind === 'teacher' ? clientName : partner,
          type: item.type?.trim() ?? '',
          location: item.location?.trim() ?? '',
        })
      }
    }
  }

  return entries.sort(compareEntries)
}

export function compareEntries(a: ClassEntry, b: ClassEntry): number {
  return (
    a.date.localeCompare(b.date) ||
    a.lessonNumber - b.lessonNumber ||
    a.time.localeCompare(b.time) ||
    a.disciplineKey.localeCompare(b.disciplineKey) ||
    a.group.localeCompare(b.group, 'ru')
  )
}

export function filterEntriesByAcademicYear(
  entries: ClassEntry[],
  year: AcademicYear,
): ClassEntry[] {
  return entries.filter((entry) => isDateInAcademicYear(entry.date, year))
}

export function filterEntriesByMonth(
  entries: ClassEntry[],
  year: number,
  monthIndex: number,
): ClassEntry[] {
  return entries.filter((entry) => isSameMonth(entry.date, year, monthIndex))
}

export function entryOccurrenceKey(entry: ClassEntry): string {
  return `${entry.date}|${entry.lessonNumber}|${entry.disciplineKey}|${entry.group}`
}

function addUnique(values: string[], value: string): void {
  if (value && !values.includes(value)) values.push(value)
}

/**
 * Collapses parallel items (subgroups, co-teachers, combined groups) into one
 * display entry per date + pair + discipline + group.
 */
export function groupEntriesForDisplay(entries: ClassEntry[]): DisplayEntry[] {
  const byKey = new Map<string, DisplayEntry>()

  for (const entry of entries) {
    const key = entryOccurrenceKey(entry)
    const existing = byKey.get(key)
    if (existing) {
      addUnique(existing.teachers, entry.teacher)
      addUnique(existing.types, entry.type)
      addUnique(existing.locations, entry.location)
      continue
    }

    byKey.set(key, {
      key,
      date: entry.date,
      lessonNumber: entry.lessonNumber,
      time: entry.time,
      discipline: entry.discipline,
      disciplineKey: entry.disciplineKey,
      group: entry.group,
      teachers: entry.teacher ? [entry.teacher] : [],
      types: entry.type ? [entry.type] : [],
      locations: entry.location ? [entry.location] : [],
    })
  }

  return [...byKey.values()].sort((a, b) => {
    return (
      a.date.localeCompare(b.date) ||
      a.lessonNumber - b.lessonNumber ||
      a.time.localeCompare(b.time) ||
      a.disciplineKey.localeCompare(b.disciplineKey) ||
      a.group.localeCompare(b.group, 'ru')
    )
  })
}

export function buildSlotMap(
  entries: DisplayEntry[],
): Record<string, DisplayEntry[]> {
  const map: Record<string, DisplayEntry[]> = {}
  for (const entry of entries) {
    const key = `${entry.date}|${entry.lessonNumber}`
    ;(map[key] ??= []).push(entry)
  }
  for (const key of Object.keys(map)) {
    map[key].sort((a, b) => {
      const primaryA = a.group || a.discipline
      const primaryB = b.group || b.discipline
      return (
        primaryA.localeCompare(primaryB, 'ru') ||
        a.disciplineKey.localeCompare(b.disciplineKey) ||
        a.time.localeCompare(b.time)
      )
    })
  }
  return map
}

export function getSubjects(entries: ClassEntry[]): SubjectSummary[] {
  const map = new Map<string, SubjectSummary>()
  const seen = new Set<string>()
  for (const entry of entries) {
    const occurrence = entryOccurrenceKey(entry)
    if (seen.has(occurrence)) continue
    seen.add(occurrence)

    const existing = map.get(entry.disciplineKey)
    if (existing) {
      existing.count += 1
    } else {
      map.set(entry.disciplineKey, {
        key: entry.disciplineKey,
        name: entry.discipline,
        count: 1,
      })
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'ru'))
}

export function getGroups(entries: ClassEntry[]): GroupSummary[] {
  const map = new Map<string, GroupSummary>()
  const seen = new Set<string>()
  for (const entry of entries) {
    if (!entry.group) continue
    const occurrence = entryOccurrenceKey(entry)
    if (seen.has(occurrence)) continue
    seen.add(occurrence)

    const existing = map.get(entry.group)
    if (existing) {
      existing.count += 1
    } else {
      map.set(entry.group, { name: entry.group, count: 1 })
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'ru'))
}

export function buildDisciplineRows(entries: ClassEntry[]): DisciplineRow[] {
  const map = new Map<string, DisciplineRow>()

  for (const entry of entries) {
    const key = `${entry.date}|${entry.lessonNumber}|${entry.disciplineKey}`
    let row = map.get(key)
    if (!row) {
      row = {
        key,
        date: entry.date,
        lessonNumber: entry.lessonNumber,
        time: entry.time,
        discipline: entry.discipline,
        disciplineKey: entry.disciplineKey,
        groups: [],
      }
      map.set(key, row)
    }

    const existingGroup = row.groups.find(
      (group) => group.name === entry.group,
    )
    if (existingGroup) {
      if (!existingGroup.teacher) existingGroup.teacher = entry.teacher
      if (!existingGroup.type) existingGroup.type = entry.type
      if (!existingGroup.location) existingGroup.location = entry.location
    } else {
      row.groups.push({
        name: entry.group,
        type: entry.type,
        location: entry.location,
        teacher: entry.teacher,
      })
    }
  }

  const rows = [...map.values()]
  for (const row of rows) {
    row.groups.sort((a, b) => a.name.localeCompare(b.name, 'ru'))
  }
  return rows.sort((a, b) => {
    return (
      a.date.localeCompare(b.date) ||
      a.lessonNumber - b.lessonNumber ||
      a.time.localeCompare(b.time) ||
      a.disciplineKey.localeCompare(b.disciplineKey)
    )
  })
}

export function uniqueSorted(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'ru'),
  )
}
