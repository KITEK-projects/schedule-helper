import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/svelte'
import App from './App.svelte'
import { app } from './lib/state/app.svelte'
import {
  disciplineSchedule,
  hoursSchedule,
  tableSchedule,
} from './lib/state/queries.svelte'
import { hoursPlans } from './lib/state/hours.svelte'
import { clearCache } from './lib/api/cache'
import type {
  DaySchedule,
  Lesson,
  LessonItem,
  ScheduleResponse,
} from './lib/api/types'

const CLIENTS = {
  groups: ['ПК-11', 'ПК-12'],
  teachers: ['Иванов И. И.'],
}

function item(
  title: string,
  partner: string,
  type = 'лекция',
  location = '101',
): LessonItem {
  return { title, partner, type, location }
}

function lesson(
  number: number,
  items: LessonItem[],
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

function jsonResponse(data: unknown): Response {
  return {
    ok: true,
    status: 200,
    json: async () => data,
  } as unknown as Response
}

function errorResponse(status: number): Response {
  return {
    ok: false,
    status,
    json: async () => ({ detail: 'error' }),
  } as unknown as Response
}

type ApiSchedules = Record<string, ScheduleResponse | 'error'>

function mockApi(schedules: ApiSchedules = {}) {
  const fetchMock = vi.fn(
    async (input: RequestInfo | URL): Promise<Response> => {
      const url = new URL(String(input))

      if (url.pathname.endsWith('/schedule/clients')) {
        return jsonResponse(CLIENTS)
      }

      if (url.pathname.endsWith('/schedule')) {
        const clientName = url.searchParams.get('client_name') ?? ''
        const value = schedules[clientName]
        if (value === 'error') return errorResponse(500)
        return jsonResponse(value ?? response(clientName, []))
      }

      return errorResponse(404)
    },
  )

  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function resetApp(url: string): void {
  tableSchedule.clear()
  disciplineSchedule.clear()
  hoursSchedule.clear()
  hoursPlans.reload()

  app.view = 'table'
  app.tableClient = null
  app.monthYear = 2026
  app.monthIndex = 8
  app.disciplineTeacher = ''
  app.disciplineYear = 2026
  app.disciplineName = ''
  app.disciplineGroup = ''
  app.hoursSemester = 1
  app.clientsError = null
  app.clientsLoading = false
  app.theme = 'system'

  window.history.replaceState({}, '', url)
  app.hydrateFromUrl()
}

function renderApp(url: string) {
  resetApp(url)
  return render(App)
}

beforeEach(async () => {
  cleanup()
  vi.unstubAllGlobals()
  clearCache()
  localStorage.clear()
  mockApi()
  await app.loadClients(true)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('app integration', () => {
  it('selects a group from the combobox and renders the month grid', async () => {
    mockApi({
      'ПК-11': response('ПК-11', [
        day('2026-09-02', [lesson(1, [item('История', 'Иванов И. И.')])]),
        day('2026-09-03', [lesson(2, [item('История', 'Иванов И. И.')])]),
      ]),
    })

    await renderApp('/?view=table&month=2026-09')

    const input = await screen.findByRole('combobox', {
      name: /Группа или преподаватель/i,
    })
    await fireEvent.input(input, { target: { value: 'ПК-11' } })

    const option = await screen.findByRole('option', { name: /ПК-11/ })
    await fireEvent.click(option)

    await waitFor(() => {
      expect(document.querySelectorAll('.week-block').length).toBeGreaterThan(0)
    })

    expect(await screen.findAllByText('История')).toHaveLength(2)
    expect(screen.getAllByText('№ 1').length).toBeGreaterThan(0)
    expect(screen.getAllByText('№ 2').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Вс').length).toBeGreaterThan(0)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    const params = new URLSearchParams(window.location.search)
    expect(params.get('client')).toBe('ПК-11')
    expect(params.get('kind')).toBe('group')
  })

  it('numbers the group view separately for each teacher', async () => {
    mockApi({
      'ПК-11': response('ПК-11', [
        day('2026-09-01', [lesson(1, [item('История', 'Иванов И. И.')])]),
        day('2026-09-03', [lesson(1, [item('История', 'Петров П. П.')])]),
      ]),
    })

    await renderApp(
      `/?view=table&client=${encodeURIComponent('ПК-11')}&kind=group&month=2026-09`,
    )

    expect(await screen.findAllByText('№ 1')).toHaveLength(2)
    expect(screen.queryByText('№ 2')).not.toBeInTheDocument()
  })

  it('selects a teacher from the combobox and renders teacher ordinals', async () => {
    mockApi({
      'Иванов И. И.': response('Иванов И. И.', [
        day('2026-09-03', [lesson(1, [item('История', 'ПК-11')])]),
      ]),
    })

    await renderApp('/?view=table&month=2026-09')

    const input = await screen.findByRole('combobox', {
      name: /Группа или преподаватель/i,
    })
    await fireEvent.input(input, { target: { value: 'Иванов' } })
    const option = await screen.findByRole('option', { name: /Иванов/ })
    await fireEvent.click(option)

    const entry = await waitFor(() => {
      const element = document.querySelector<HTMLElement>('.entry')
      expect(element).not.toBeNull()
      return element as HTMLElement
    })

    await waitFor(() => {
      expect(entry.textContent).toContain('№ 1')
    })
    expect(entry.textContent).toContain('ПК-11')

    const params = new URLSearchParams(window.location.search)
    expect(params.get('client')).toBe('Иванов И. И.')
    expect(params.get('kind')).toBe('teacher')
  })

  it('counts teacher ordinals independently of other teachers', async () => {
    const teacherDays = [
      day('2026-09-01', [
        lesson(1, [item('История', 'ПК-11')]),
        lesson(2, [item('История', 'ПК-11')]),
        lesson(3, [item('История', 'ПК-11')]),
      ]),
      day('2026-09-02', [
        lesson(1, [item('История', 'ПК-11')]),
        lesson(2, [item('История', 'ПК-11')]),
        lesson(3, [item('История', 'ПК-11')]),
      ]),
      day('2026-09-03', [
        lesson(1, [item('История', 'ПК-11')]),
        lesson(2, [item('История', 'ПК-11')]),
        lesson(3, [item('История', 'ПК-11')]),
      ]),
      day('2026-09-07', [lesson(1, [item('История', 'ПК-11')])]),
    ]

    mockApi({
      'Иванов И. И.': response('Иванов И. И.', teacherDays),
      'ПК-11': response('ПК-11', [
        ...teacherDays,
        day('2026-09-04', [lesson(1, [item('История', 'Петров П. П.')])]),
      ]),
    })

    await renderApp(
      `/?view=table&client=${encodeURIComponent('Иванов И. И.')}&kind=teacher&month=2026-09`,
    )

    expect(await screen.findByText('№ 10')).toBeInTheDocument()
    expect(screen.queryByText('№ 11')).not.toBeInTheDocument()
  })

  it('keeps an explicit group filter on the discipline screen', async () => {
    mockApi({
      'Иванов И. И.': response('Иванов И. И.', [
        day('2026-09-01', [
          lesson(1, [item('История', 'ПК-11')]),
          lesson(2, [item('История', 'ПК-12')]),
        ]),
        day('2026-09-03', [lesson(1, [item('История', 'ПК-11')])]),
      ]),
      'ПК-11': response('ПК-11', [
        day('2026-09-01', [lesson(1, [item('История', 'Иванов И. И.')])]),
        day('2026-09-03', [lesson(1, [item('История', 'Иванов И. И.')])]),
      ]),
      'ПК-12': response('ПК-12', [
        day('2026-09-01', [lesson(2, [item('История', 'Иванов И. И.')])]),
      ]),
    })

    await renderApp(
      `/?view=discipline&teacher=${encodeURIComponent('Иванов И. И.')}&year=2026&discipline=${encodeURIComponent('История')}&group=${encodeURIComponent('ПК-11')}`,
    )

    await waitFor(() => {
      expect(document.querySelectorAll('.class-row').length).toBe(2)
    })

    const activeChip = document.querySelector('.group-chips .chip.active')
    expect(activeChip?.textContent).toContain('ПК-11')

    const rows = [...document.querySelectorAll('.class-row')]
    expect(rows.every((row) => row.textContent?.includes('ПК-11'))).toBe(true)
    expect(rows.some((row) => row.textContent?.includes('ПК-12'))).toBe(false)

    await screen.findByText('№ 2')

    await fireEvent.click(screen.getByRole('button', { name: 'Все группы' }))
    await waitFor(() => {
      expect(document.querySelectorAll('.class-row').length).toBe(3)
    })
  })

  it('renders disabled selects with an inline chevron before a teacher is chosen', async () => {
    mockApi()

    await renderApp('/?view=discipline')

    const year = screen.getByLabelText('Учебный год')
    const discipline = screen.getByLabelText('Дисциплина')

    expect(year).toBeDisabled()
    expect(discipline).toBeDisabled()
    expect(year.parentElement?.querySelector('.select-chevron')).not.toBeNull()
    expect(
      discipline.parentElement?.querySelector('.select-chevron'),
    ).not.toBeNull()
  })

  it('shows an API error banner', async () => {
    mockApi({ 'ПК-11': 'error' })

    await renderApp(
      `/?view=table&client=${encodeURIComponent('ПК-11')}&kind=group&month=2026-09`,
    )

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/Сервер вернул ошибку 500/)
  })

  it('navigates between months', async () => {
    mockApi({
      'ПК-11': response('ПК-11', []),
    })

    await renderApp(
      `/?view=table&client=${encodeURIComponent('ПК-11')}&kind=group&month=2026-09`,
    )

    expect(await screen.findByText('Сентябрь 2026 г.')).toBeInTheDocument()
    await fireEvent.click(
      screen.getByRole('button', { name: 'Следующий месяц' }),
    )
    expect(await screen.findByText('Октябрь 2026 г.')).toBeInTheDocument()
  })

  it('renders monthly hours and the remaining pairs calculator', async () => {
    mockApi({
      'Иванов И. И.': response('Иванов И. И.', [
        day('2026-09-01', [
          lesson(1, [item('История', 'ПК-11')]),
          lesson(2, [item('История', 'ПК-12')]),
        ]),
        day('2026-09-03', [lesson(1, [item('История', 'ПК-11')])]),
      ]),
    })

    await renderApp(
      `/?view=hours&teacher=${encodeURIComponent('Иванов И. И.')}&year=2026&semester=1`,
    )

    expect(await screen.findByText('Часы за учебный год')).toBeInTheDocument()
    expect(await screen.findByText('Осталось пар')).toBeInTheDocument()

    const hoursTable = document.querySelector('.hours-table')
    expect(hoursTable?.textContent).toContain('История')
    expect(hoursTable?.textContent).toContain('ПК-11')
    expect(hoursTable?.textContent).toContain('ПК-12')
    expect(hoursTable?.textContent).toContain('Сентябрь')
    expect(hoursTable?.textContent).toContain('6')
    expect(
      screen.getByRole('option', { name: 'Оба семестра' }),
    ).toBeInTheDocument()

    const rows = document.querySelectorAll('.remaining-table tbody tr')
    expect(rows).toHaveLength(2)

    const firstCells = rows[0].querySelectorAll('td')
    expect(firstCells[0].textContent).toContain('ПК-11')
    expect(firstCells[1]?.textContent?.trim()).toBe('2')
    expect(firstCells[2]?.textContent?.trim()).toBe('2')

    const secondCells = rows[1].querySelectorAll('td')
    expect(secondCells[0].textContent).toContain('ПК-12')
    expect(secondCells[1]?.textContent?.trim()).toBe('1')
    expect(secondCells[2]?.textContent?.trim()).toBe('1')

    const planInput = screen.getByLabelText(
      'Всего пар: История, ПК-11',
    ) as HTMLInputElement
    await fireEvent.input(planInput, { target: { value: '10' } })

    await waitFor(() => {
      const updated = document.querySelectorAll('.remaining-table tbody tr')[0]
      const updatedCells = updated?.querySelectorAll('td')
      expect(updatedCells?.[4]?.textContent?.trim()).toBe('8')
    })

    const stored = JSON.parse(
      localStorage.getItem('schedule-helper:hours-plan') ?? '{}',
    ) as Record<string, number>
    expect(Object.values(stored)).toContain(10)

    const params = new URLSearchParams(window.location.search)
    expect(params.get('view')).toBe('hours')
    expect(params.get('semester')).toBe('1')
  })

  it('hides the semester column when both semesters are selected', async () => {
    mockApi({
      'Иванов И. И.': response('Иванов И. И.', [
        day('2026-09-01', [lesson(1, [item('История', 'ПК-11')])]),
      ]),
    })

    await renderApp(
      `/?view=hours&teacher=${encodeURIComponent('Иванов И. И.')}&year=2026&semester=all`,
    )

    await screen.findByText('Осталось пар')

    const headers = [
      ...document.querySelectorAll('.remaining-table thead th'),
    ].map((header) => header.textContent?.trim())
    expect(headers).not.toContain('Пар в семестре')
    expect(headers).toContain('Пар в году')

    const params = new URLSearchParams(window.location.search)
    expect(params.get('semester')).toBe('all')
  })

  it('switches the remaining table between pairs and hours', async () => {
    mockApi({
      'Иванов И. И.': response('Иванов И. И.', [
        day('2026-09-01', [lesson(1, [item('История', 'ПК-11')])]),
      ]),
    })

    await renderApp(
      `/?view=hours&teacher=${encodeURIComponent('Иванов И. И.')}&year=2026&semester=1`,
    )

    await screen.findByText('Осталось пар')

    const planInput = screen.getByLabelText(
      'Всего пар: История, ПК-11',
    ) as HTMLInputElement
    await fireEvent.input(planInput, { target: { value: '10' } })

    await fireEvent.click(screen.getByLabelText('Часы'))

    await waitFor(() => {
      expect(screen.getByText('Осталось часов')).toBeInTheDocument()
    })

    const table = document.querySelector('.remaining-table')
    expect(table?.textContent).toContain('Всего часов')

    const cells = document.querySelectorAll('.remaining-table tbody tr td')
    expect(cells[1]?.textContent?.trim()).toBe('2')
    expect(cells[2]?.textContent?.trim()).toBe('2')
    expect(cells[3]?.querySelector<HTMLInputElement>('input')?.value).toBe('20')
    expect(cells[4]?.textContent?.trim()).toBe('18')

    const hoursInput = screen.getByLabelText(
      'Всего часов: История, ПК-11',
    ) as HTMLInputElement
    await fireEvent.input(hoursInput, { target: { value: '40' } })

    await waitFor(() => {
      const updated = document.querySelectorAll('.remaining-table tbody tr td')
      expect(updated[4]?.textContent?.trim()).toBe('38')
    })

    await fireEvent.click(screen.getByLabelText('Пары'))

    await waitFor(() => {
      expect(screen.getByText('Осталось пар')).toBeInTheDocument()
    })
    expect(
      (screen.getByLabelText('Всего пар: История, ПК-11') as HTMLInputElement)
        .value,
    ).toBe('20')
  })
})
