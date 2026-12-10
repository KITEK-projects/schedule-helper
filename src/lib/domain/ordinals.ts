import type { ClassEntry } from './schedule'
import { normalizeDiscipline } from './schedule'

export interface OrdinalSequence {
  key: string
  disciplineKey: string
  group: string
  teacher: string
  total: number
  firstDate?: string
  lastDate?: string
}

export interface OrdinalIndex {
  byOccurrence: Record<string, number>
  bySequence: Record<string, OrdinalSequence>
}

export interface OrdinalInfo {
  teacher: string
  ordinal?: number
}

export interface OrdinalEntry {
  date: string
  lessonNumber: number
  disciplineKey: string
  group: string
  teachers: string[]
}

interface Occurrence {
  key: string
  sequenceKey: string
  date: string
  lessonNumber: number
  time: string
  disciplineKey: string
  group: string
  teacher: string
}

export function emptyOrdinalIndex(): OrdinalIndex {
  return { byOccurrence: {}, bySequence: {} }
}

export function ordinalSequenceKey(
  disciplineKey: string,
  group: string,
  teacher: string,
): string {
  return `${disciplineKey}\u0001${group}\u0001${teacher}`
}

export function ordinalOccurrenceKey(
  date: string,
  lessonNumber: number,
  disciplineKey: string,
  group: string,
  teacher: string,
): string {
  return `${date}\u0001${lessonNumber}\u0001${disciplineKey}\u0001${group}\u0001${teacher}`
}

export function getOrdinal(
  index: OrdinalIndex,
  date: string,
  lessonNumber: number,
  disciplineKey: string,
  group: string,
  teacher: string,
): number | undefined {
  return index.byOccurrence[
    ordinalOccurrenceKey(date, lessonNumber, disciplineKey, group, teacher)
  ]
}

/**
 * Builds independent per-(discipline, group, teacher) sequences.
 *
 * The selected client's schedule is the source of truth: in a group view every
 * teacher gets their own counter; in a teacher view only that teacher's classes
 * are counted. A slot shared by several teachers counts once for each of them.
 */
export function buildOrdinalIndex(entries: Iterable<ClassEntry>): OrdinalIndex {
  const seen = new Set<string>()
  const occurrences: Occurrence[] = []

  for (const entry of entries) {
    const disciplineKey = normalizeDiscipline(entry.discipline)
    if (!disciplineKey) continue

    const group = entry.group ?? ''
    const teacher = entry.teacher ?? ''
    const key = ordinalOccurrenceKey(
      entry.date,
      entry.lessonNumber,
      disciplineKey,
      group,
      teacher,
    )
    if (seen.has(key)) continue
    seen.add(key)

    occurrences.push({
      key,
      sequenceKey: ordinalSequenceKey(disciplineKey, group, teacher),
      date: entry.date,
      lessonNumber: entry.lessonNumber,
      time: entry.time ?? '',
      disciplineKey,
      group,
      teacher,
    })
  }

  occurrences.sort((a, b) => {
    return (
      a.date.localeCompare(b.date) ||
      a.lessonNumber - b.lessonNumber ||
      a.time.localeCompare(b.time) ||
      a.disciplineKey.localeCompare(b.disciplineKey) ||
      a.group.localeCompare(b.group, 'ru') ||
      a.teacher.localeCompare(b.teacher, 'ru')
    )
  })

  const byOccurrence: Record<string, number> = {}
  const bySequence: Record<string, OrdinalSequence> = {}

  for (const occurrence of occurrences) {
    let sequence = bySequence[occurrence.sequenceKey]
    if (!sequence) {
      sequence = {
        key: occurrence.sequenceKey,
        disciplineKey: occurrence.disciplineKey,
        group: occurrence.group,
        teacher: occurrence.teacher,
        total: 0,
        firstDate: occurrence.date,
      }
      bySequence[occurrence.sequenceKey] = sequence
    }

    sequence.total += 1
    sequence.lastDate = occurrence.date
    byOccurrence[occurrence.key] = sequence.total
  }

  return { byOccurrence, bySequence }
}

export function getSequence(
  index: OrdinalIndex,
  disciplineKey: string,
  group: string,
  teacher: string,
): OrdinalSequence | undefined {
  return index.bySequence[ordinalSequenceKey(disciplineKey, group, teacher)]
}

export function getEntryOrdinals(
  index: OrdinalIndex,
  entry: OrdinalEntry,
): OrdinalInfo[] {
  const teachers = entry.teachers.length > 0 ? entry.teachers : ['']
  return teachers.map((teacher) => ({
    teacher,
    ordinal: getOrdinal(
      index,
      entry.date,
      entry.lessonNumber,
      entry.disciplineKey,
      entry.group,
      teacher,
    ),
  }))
}

export function formatOrdinalNumbers(infos: OrdinalInfo[]): string | undefined {
  const numbers = infos
    .map((info) => info.ordinal)
    .filter((value): value is number => value !== undefined)
  if (numbers.length === 0) return undefined

  const unique = [...new Set(numbers)]
  return unique.length === 1 ? String(unique[0]) : unique.join('/')
}
