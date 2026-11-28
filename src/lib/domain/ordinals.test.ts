import { describe, expect, it } from 'vitest'
import type {
  DaySchedule,
  Lesson,
  ScheduleResponse,
} from '../api/types'
import {
  buildOrdinalIndex,
  getOrdinal,
  getSequence,
} from './ordinals'

function item(title: string, partner: string, type = 'лекция') {
  return { title, partner, type, location: '101' }
}

function lesson(
  number: number,
  items: ReturnType<typeof item>[],
  time = '08:45 - 10:05',
): Lesson {
  return { number, time, items }
}

function day(date: string, lessons: Lesson[]): DaySchedule {
  return { date, week_day: 0, lessons }
}

function response(
  clientName: string,
  schedules: DaySchedule[],
): ScheduleResponse {
  return {
    client_name: clientName,
    last_update: '2026-09-01T12:00:00+06:00',
    schedules,
  }
}

describe('discipline ordinals', () => {
  it('keeps independent counters per group', () => {
    const schedules = new Map<string, ScheduleResponse>([
      [
        'ПК-11',
        response('ПК-11', [
          day('2026-09-01', [lesson(1, [item('История', 'Иванов')])]),
          day('2026-09-03', [lesson(2, [item('История', 'Иванов')])]),
        ]),
      ],
      [
        'ПК-12',
        response('ПК-12', [
          day('2026-09-01', [lesson(2, [item('История', 'Петров')])]),
        ]),
      ],
    ])

    const index = buildOrdinalIndex(schedules)

    expect(
      getOrdinal(index, '2026-09-01', 1, 'история', 'ПК-11'),
    ).toBe(1)
    expect(
      getOrdinal(index, '2026-09-03', 2, 'история', 'ПК-11'),
    ).toBe(2)
    expect(
      getOrdinal(index, '2026-09-01', 2, 'история', 'ПК-12'),
    ).toBe(1)
    expect(getSequence(index, 'история', 'ПК-11')?.total).toBe(2)
    expect(getSequence(index, 'история', 'ПК-12')?.total).toBe(1)
  })

  it('counts a shared subject once when two teachers are in the same slot', () => {
    const schedules = new Map<string, ScheduleResponse>([
      [
        'ПК-11',
        response('ПК-11', [
          day('2026-09-01', [
            lesson(1, [
              item('История', 'Иванов'),
              item('История', 'Петров'),
            ]),
          ]),
          day('2026-09-08', [lesson(1, [item('История', 'Иванов')])]),
        ]),
      ],
    ])

    const index = buildOrdinalIndex(schedules)

    expect(
      getOrdinal(index, '2026-09-01', 1, 'история', 'ПК-11'),
    ).toBe(1)
    expect(
      getOrdinal(index, '2026-09-08', 1, 'история', 'ПК-11'),
    ).toBe(2)
    expect(getSequence(index, 'история', 'ПК-11')?.total).toBe(2)
  })

  it('counts two teachers in different slots separately', () => {
    const schedules = new Map<string, ScheduleResponse>([
      [
        'ПК-11',
        response('ПК-11', [
          day('2026-09-01', [lesson(1, [item('История', 'Иванов')])]),
          day('2026-09-01', [lesson(2, [item('История', 'Петров')])]),
        ]),
      ],
    ])

    const index = buildOrdinalIndex(schedules)

    expect(
      getOrdinal(index, '2026-09-01', 1, 'история', 'ПК-11'),
    ).toBe(1)
    expect(
      getOrdinal(index, '2026-09-01', 2, 'история', 'ПК-11'),
    ).toBe(2)
  })

  it('counts a double pair as two classes', () => {
    const schedules = new Map<string, ScheduleResponse>([
      [
        'ПК-11',
        response('ПК-11', [
          day('2026-09-01', [
            lesson(1, [item('Математика', 'Иванов')]),
            lesson(2, [item('Математика', 'Иванов')]),
          ]),
        ]),
      ],
    ])

    const index = buildOrdinalIndex(schedules)

    expect(getOrdinal(index, '2026-09-01', 1, 'математика', 'ПК-11')).toBe(
      1,
    )
    expect(getOrdinal(index, '2026-09-01', 2, 'математика', 'ПК-11')).toBe(
      2,
    )
  })

  it('deduplicates duplicate items in one slot', () => {
    const schedules = new Map<string, ScheduleResponse>([
      [
        'ПК-11',
        response('ПК-11', [
          day('2026-09-01', [
            lesson(1, [
              item('История', 'Иванов'),
              item('История', 'Иванов'),
            ]),
          ]),
        ]),
      ],
    ])

    const index = buildOrdinalIndex(schedules)

    expect(getSequence(index, 'история', 'ПК-11')?.total).toBe(1)
  })

  it('normalizes discipline titles for the sequence key', () => {
    const schedules = new Map<string, ScheduleResponse>([
      [
        'ПК-11',
        response('ПК-11', [
          day('2026-09-01', [lesson(1, [item('  История  ', 'Иванов')])]),
          day('2026-09-02', [lesson(1, [item('история', 'Петров')])]),
        ]),
      ],
    ])

    const index = buildOrdinalIndex(schedules)

    expect(getSequence(index, 'история', 'ПК-11')?.total).toBe(2)
    expect(getOrdinal(index, '2026-09-02', 1, 'история', 'ПК-11')).toBe(2)
  })
})
