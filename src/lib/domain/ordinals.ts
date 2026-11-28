import type { ScheduleResponse } from '../api/types'
import { normalizeDiscipline } from './schedule'

export interface OrdinalSequence {
  key: string
  disciplineKey: string
  group: string
  total: number
  firstDate?: string
  lastDate?: string
}

export interface OrdinalIndex {
  byOccurrence: Record<string, number>
  bySequence: Record<string, OrdinalSequence>
}

interface Occurrence {
  key: string
  sequenceKey: string
  date: string
  lessonNumber: number
  time: string
  disciplineKey: string
  group: string
}

export function emptyOrdinalIndex(): OrdinalIndex {
  return { byOccurrence: {}, bySequence: {} }
}

export function ordinalSequenceKey(
  disciplineKey: string,
  group: string,
): string {
  return `${disciplineKey}\u0001${group}`
}

export function ordinalOccurrenceKey(
  date: string,
  lessonNumber: number,
  disciplineKey: string,
  group: string,
): string {
  return `${date}\u0001${lessonNumber}\u0001${disciplineKey}\u0001${group}`
}

export function getOrdinal(
  index: OrdinalIndex,
  date: string,
  lessonNumber: number,
  disciplineKey: string,
  group: string,
): number | undefined {
  return index.byOccurrence[
    ordinalOccurrenceKey(date, lessonNumber, disciplineKey, group)
  ]
}

/**
 * Builds independent per-(discipline, group) sequences from group schedules.
 *
 * The group schedule is the source of truth: a class shared by two teachers
 * appears twice in the raw data but must count once for the group.
 */
export function buildOrdinalIndex(
  groupSchedules: Iterable<[string, ScheduleResponse]>,
): OrdinalIndex {
  const seen = new Set<string>()
  const occurrences: Occurrence[] = []

  for (const [groupName, response] of groupSchedules) {
    for (const day of response.schedules ?? []) {
      for (const lesson of day.lessons ?? []) {
        for (const item of lesson.items ?? []) {
          const disciplineKey = normalizeDiscipline(item.title ?? '')
          if (!disciplineKey) continue

          const key = ordinalOccurrenceKey(
            day.date,
            lesson.number,
            disciplineKey,
            groupName,
          )
          if (seen.has(key)) continue
          seen.add(key)

          occurrences.push({
            key,
            sequenceKey: ordinalSequenceKey(disciplineKey, groupName),
            date: day.date,
            lessonNumber: lesson.number,
            time: lesson.time ?? '',
            disciplineKey,
            group: groupName,
          })
        }
      }
    }
  }

  occurrences.sort((a, b) => {
    return (
      a.date.localeCompare(b.date) ||
      a.lessonNumber - b.lessonNumber ||
      a.time.localeCompare(b.time) ||
      a.disciplineKey.localeCompare(b.disciplineKey) ||
      a.group.localeCompare(b.group, 'ru')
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
): OrdinalSequence | undefined {
  return index.bySequence[ordinalSequenceKey(disciplineKey, group)]
}
