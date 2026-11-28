import type { ClientsResponse, ScheduleResponse } from './types'
import { cached } from './cache'
import { fetchJson } from './http'

const API_BASE = 'https://app.omsktec.ru/api'
const CLIENTS_TTL_MS = 6 * 60 * 60 * 1000
const SCHEDULE_TTL_MS = 10 * 60 * 1000

export function getClients(force = false): Promise<ClientsResponse> {
  return cached(
    'clients',
    CLIENTS_TTL_MS,
    async () => {
      const data = await fetchJson<ClientsResponse>(
        `${API_BASE}/schedule/clients`,
      )
      return {
        groups: Array.isArray(data.groups) ? data.groups : [],
        teachers: Array.isArray(data.teachers) ? data.teachers : [],
      }
    },
    force,
  )
}

export function getSchedule(
  clientName: string,
  fromDate: string,
  force = false,
): Promise<ScheduleResponse> {
  const key = `schedule:${clientName}|${fromDate}`
  return cached(
    key,
    SCHEDULE_TTL_MS,
    async () => {
      const params = new URLSearchParams({ client_name: clientName })
      const data = await fetchJson<ScheduleResponse>(
        `${API_BASE}/schedule?${params.toString()}`,
        {
          headers: {
            'X-CLIENT-TIME': `${fromDate}T12:00:00.000Z`,
          },
        },
      )
      return normalizeScheduleResponse(data)
    },
    force,
  )
}

export function getAcademicYearSchedule(
  clientName: string,
  startYear: number,
  force = false,
): Promise<ScheduleResponse> {
  return getSchedule(clientName, `${startYear}-09-01`, force)
}

function normalizeScheduleResponse(
  data: ScheduleResponse,
): ScheduleResponse {
  const schedules = Array.isArray(data.schedules) ? data.schedules : []

  return {
    client_name: data.client_name,
    last_update: data.last_update ?? '',
    schedules: schedules
      .filter((day) => typeof day?.date === 'string')
      .map((day) => ({
        date: day.date,
        week_day: Number(day.week_day) || 0,
        lessons: Array.isArray(day.lessons)
          ? day.lessons
              .filter((lesson) => Number.isFinite(lesson?.number))
              .map((lesson) => ({
                number: lesson.number,
                time: lesson.time ?? '',
                items: Array.isArray(lesson.items)
                  ? lesson.items.filter((item) => item?.title)
                  : [],
              }))
          : [],
      })),
  }
}
