import type { ScheduleResponse } from '../api/types'
import { getAcademicYearSchedule } from '../api/schedule'
import { ApiError } from '../api/http'
import {
  filterEntriesByAcademicYear,
  flattenEntries,
  type ClassEntry,
  type Client,
} from '../domain/schedule'
import { getAcademicYear } from '../domain/academic'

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
      const raw = await getAcademicYearSchedule(client.name, startYear, force)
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

export const tableSchedule = new AcademicYearQuery()
export const disciplineSchedule = new AcademicYearQuery()
export const hoursSchedule = new AcademicYearQuery()
