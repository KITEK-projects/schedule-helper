import { describe, expect, it } from 'vitest'
import type { DaySchedule, ScheduleResponse } from '../api/types'
import {
  buildDisciplineRows,
  buildSlotMap,
  filterEntriesByAcademicYear,
  flattenEntries,
  getGroups,
  getSubjects,
  groupEntriesForDisplay,
} from './schedule'
import { getAcademicYear } from './academic'

function response(kindName: string, schedules: DaySchedule[]): ScheduleResponse {
  return {
    client_name: kindName,
    last_update: '2026-09-01T12:00:00+06:00',
    schedules,
  }
}

const groupResponse = response('ПК-11', [
  {
    date: '2026-09-01',
    week_day: 1,
    lessons: [
      {
        number: 1,
        time: '08:45 - 10:05',
        items: [
          { title: 'История', type: 'лекция', partner: 'Иванов И. И.', location: '101' },
        ],
      },
      {
        number: 2,
        time: '10:15 - 11:35',
        items: [
          { title: 'История', type: 'практика', partner: 'Петров П. П.', location: '202' },
          { title: 'История', type: 'практика', partner: 'Петров П. П.', location: '202' },
        ],
      },
    ],
  },
  {
    date: '2026-09-02',
    week_day: 2,
    lessons: [
      {
        number: 1,
        time: '08:45 - 10:05',
        items: [
          { title: 'Математика', type: 'лекция', partner: 'Сидоров С. С.' },
        ],
      },
    ],
  },
])

describe('schedule domain', () => {
  it('flattens group entries with teacher partners', () => {
    const entries = flattenEntries(groupResponse, 'group')
    expect(entries).toHaveLength(4)
    expect(entries[0]).toMatchObject({
      group: 'ПК-11',
      teacher: 'Иванов И. И.',
      discipline: 'История',
      disciplineKey: 'история',
    })
  })

  it('flattens teacher entries with group partners', () => {
    const teacherResponse = response('Иванов И. И.', [
      {
        date: '2026-09-01',
        week_day: 1,
        lessons: [
          {
            number: 1,
            time: '08:45 - 10:05',
            items: [
              { title: 'История', type: 'лекция', partner: 'ПК-11' },
              { title: 'История', type: 'лекция', partner: 'ПК-12' },
            ],
          },
        ],
      },
    ])

    const entries = flattenEntries(teacherResponse, 'teacher')
    expect(entries).toHaveLength(2)
    expect(entries.map((entry) => entry.group)).toEqual(['ПК-11', 'ПК-12'])
    expect(entries[0].teacher).toBe('Иванов И. И.')
  })

  it('combines parallel items into one display entry', () => {
    const entries = flattenEntries(groupResponse, 'group')
    const display = groupEntriesForDisplay(entries)
    expect(display).toHaveLength(3)
    expect(display[0].teachers).toEqual(['Иванов И. И.'])
    expect(display[1].teachers).toEqual(['Петров П. П.'])
  })

  it('builds slot maps and discipline rows', () => {
    const entries = flattenEntries(groupResponse, 'group')
    const display = groupEntriesForDisplay(entries)
    const slots = buildSlotMap(display)
    expect(slots['2026-09-01|1']).toHaveLength(1)
    expect(slots['2026-09-01|2']).toHaveLength(1)

    const rows = buildDisciplineRows(entries)
    expect(rows).toHaveLength(3)
    expect(rows[1].groups).toHaveLength(1)
  })

  it('builds subject and group summaries', () => {
    const entries = flattenEntries(groupResponse, 'group')
    const subjects = getSubjects(entries)
    expect(subjects.map((subject) => subject.name)).toEqual([
      'История',
      'Математика',
    ])
    expect(subjects.find((subject) => subject.name === 'История')?.count).toBe(
      2,
    )
    expect(
      subjects.find((subject) => subject.name === 'Математика')?.count,
    ).toBe(1)
    expect(getGroups(entries)).toEqual([{ name: 'ПК-11', count: 3 }])
  })

  it('filters by academic year', () => {
    const entries = flattenEntries(groupResponse, 'group')
    const year = getAcademicYear(2026)
    expect(filterEntriesByAcademicYear(entries, year)).toHaveLength(4)
    expect(filterEntriesByAcademicYear(entries, getAcademicYear(2025))).toHaveLength(0)
  })
})
