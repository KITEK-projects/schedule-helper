import type { ScheduleResponse } from '../api/types'
import { getAcademicYearSchedule } from '../api/schedule'
import { ApiError } from '../api/http'
import {
  filterEntriesByAcademicYear,
  flattenEntries,
  uniqueSorted,
  type ClassEntry,
  type Client,
} from '../domain/schedule'
import {
  buildOrdinalIndex,
  emptyOrdinalIndex,
  type OrdinalIndex,
} from '../domain/ordinals'
import {
  filterSchedulesByAcademicYear,
  getAcademicYear,
} from '../domain/academic'

export interface AcademicYearData {
  client: Client
  startYear: number
  response: ScheduleResponse
  entries: ClassEntry[]
  lastUpdate: string
}

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message
  return fallback
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length)
  let cursor = 0
  const workers = Array.from(
    { length: Math.min(limit, items.length) },
    async () => {
      while (cursor < items.length) {
        const index = cursor
        cursor += 1
        results[index] = await fn(items[index])
      }
    },
  )
  await Promise.all(workers)
  return results
}

export class AcademicYearQuery {
  data = $state<AcademicYearData | null>(null)
  loading = $state(false)
  error = $state<string | null>(null)

  private requestId = 0
  private currentKey = ''

  async load(
    client: Client | null,
    startYear: number,
    force = false,
  ): Promise<void> {
    if (!client) {
      this.clear()
      return
    }

    const key = `${client.kind}:${client.name}|${startYear}`
    if (!force && key === this.currentKey && (this.data || this.loading)) {
      return
    }

    const keyChanged = key !== this.currentKey
    this.currentKey = key
    const id = ++this.requestId
    this.loading = true
    this.error = null

    if (keyChanged) this.data = null

    try {
      const raw = await getAcademicYearSchedule(
        client.name,
        startYear,
        force,
      )
      if (id !== this.requestId) return

      const year = getAcademicYear(startYear)
      const response: ScheduleResponse = {
        ...raw,
        schedules: raw.schedules.filter(
          (day) => day.date >= year.startDate && day.date <= year.endDate,
        ),
      }
      const entries = filterEntriesByAcademicYear(
        flattenEntries(response, client.kind),
        year,
      )

      this.data = {
        client,
        startYear,
        response,
        entries,
        lastUpdate: raw.last_update,
      }
    } catch (error) {
      if (id !== this.requestId) return
      this.error = errorMessage(error, 'Не удалось загрузить расписание')
    } finally {
      if (id === this.requestId) this.loading = false
    }
  }

  refresh(): void {
    if (this.data) {
      void this.load(this.data.client, this.data.startYear, true)
    }
  }

  clear(): void {
    this.requestId += 1
    this.currentKey = ''
    this.data = null
    this.loading = false
    this.error = null
  }
}

interface GroupFetchSuccess {
  group: string
  response: ScheduleResponse
}

interface GroupFetchFailure {
  group: string
  error: unknown
}

type GroupFetchResult = GroupFetchSuccess | GroupFetchFailure

export class GroupOrdinalStore {
  index = $state<OrdinalIndex>(emptyOrdinalIndex())
  loading = $state(false)
  error = $state<string | null>(null)
  failedGroups = $state<string[]>([])

  private requestId = 0
  private currentKey = ''
  private lastGroups: string[] = []
  private lastYear = 0

  async load(
    groups: string[],
    startYear: number,
    force = false,
  ): Promise<void> {
    const unique = uniqueSorted(groups)
    this.lastGroups = unique
    this.lastYear = startYear
    const key = `${startYear}|${unique.join('\u0001')}`

    if (!force && key === this.currentKey && !this.error) return

    const keyChanged = key !== this.currentKey
    this.currentKey = key
    const id = ++this.requestId
    this.error = null

    if (unique.length === 0) {
      this.index = emptyOrdinalIndex()
      this.failedGroups = []
      this.loading = false
      return
    }

    if (keyChanged) this.index = emptyOrdinalIndex()
    this.loading = true

    const year = getAcademicYear(startYear)
    const results = await mapWithConcurrency(
      unique,
      4,
      async (group): Promise<GroupFetchResult> => {
        try {
          const response = await getAcademicYearSchedule(
            group,
            startYear,
            force,
          )
          return {
            group,
            response: {
              ...response,
              schedules: filterSchedulesByAcademicYear(
                response.schedules,
                year,
              ),
            },
          }
        } catch (error) {
          return { group, error }
        }
      },
    )

    if (id !== this.requestId) return

    const schedules: Record<string, ScheduleResponse> = {}
    const failed: string[] = []
    for (const result of results) {
      if ('response' in result) schedules[result.group] = result.response
      else failed.push(result.group)
    }

    this.index = buildOrdinalIndex(Object.entries(schedules))
    this.failedGroups = failed
    this.error =
      failed.length > 0
        ? `Не удалось загрузить данные для ${failed.length} групп(ы)`
        : null
    this.loading = false
  }

  refresh(): void {
    if (this.lastGroups.length > 0) {
      void this.load(this.lastGroups, this.lastYear, true)
    }
  }

  clear(): void {
    this.requestId += 1
    this.currentKey = ''
    this.index = emptyOrdinalIndex()
    this.loading = false
    this.error = null
    this.failedGroups = []
  }
}

export const tableSchedule = new AcademicYearQuery()
export const disciplineSchedule = new AcademicYearQuery()
export const hoursSchedule = new AcademicYearQuery()
export const tableOrdinals = new GroupOrdinalStore()
export const disciplineOrdinals = new GroupOrdinalStore()
