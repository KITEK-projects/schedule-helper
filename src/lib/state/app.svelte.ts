import type { Client, ClientKind } from '../domain/schedule'
import { normalizeDiscipline } from '../domain/schedule'
import {
  ACADEMIC_YEAR_START_MONTH,
  currentAcademicYearStart,
  currentMonth,
  getAcademicYear,
  getAvailableAcademicYears,
} from '../domain/academic'
import { getClients } from '../api/schedule'
import { ApiError } from '../api/http'
import { SvelteURLSearchParams } from 'svelte/reactivity'
import { currentSemester, type SemesterSelection } from '../domain/hours'

export type View = 'table' | 'discipline' | 'hours'
export type Theme = 'system' | 'light' | 'dark'

const THEME_KEY = 'schedule-helper:theme'
const LAST_CLIENT_KEY = 'schedule-helper:last-table-client'
const LAST_TEACHER_KEY = 'schedule-helper:last-teacher'

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Storage can be unavailable in private mode; the app still works.
  }
}

function removeStorage(key: string): void {
  try {
    localStorage.removeItem(key)
  } catch {
    // Ignore.
  }
}

function isClientKind(value: string | null): value is ClientKind {
  return value === 'group' || value === 'teacher'
}

function parseMonth(
  value: string | null,
): { year: number; monthIndex: number } | null {
  if (!value) return null
  const match = /^(\d{4})-(\d{2})$/.exec(value)
  if (!match) return null
  const year = Number(match[1])
  const monthIndex = Number(match[2]) - 1
  if (monthIndex < 0 || monthIndex > 11) return null
  return { year, monthIndex }
}

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  return 'Не удалось загрузить список групп и преподавателей'
}

class AppState {
  view = $state<View>('table')
  tableClient = $state<Client | null>(null)
  monthYear = $state(currentMonth().year)
  monthIndex = $state(currentMonth().monthIndex)

  disciplineTeacher = $state('')
  disciplineYear = $state(currentAcademicYearStart())
  disciplineName = $state('')
  disciplineGroup = $state('')
  hoursSemester = $state<SemesterSelection>(currentSemester())

  theme = $state<Theme>('system')
  resolvedTheme = $state<'light' | 'dark'>('light')

  clients = $state<Client[]>([])
  clientsLoading = $state(false)
  clientsError = $state<string | null>(null)

  private pendingClientName: string | null = null
  private pendingClientKind: ClientKind | null = null
  private mediaQuery: MediaQueryList | null = null
  private initialized = false

  constructor() {
    if (typeof window !== 'undefined') {
      this.initTheme()
      this.hydrateFromUrl()
    }
  }

  get disciplineKey(): string {
    return normalizeDiscipline(this.disciplineName)
  }

  get isTeacherSelected(): boolean {
    return Boolean(this.disciplineTeacher)
  }

  get academicYears() {
    return getAvailableAcademicYears()
  }

  get monthAcademicYear() {
    return this.monthYear >= 0 && this.monthIndex >= 0
      ? getAcademicYear(
          this.monthIndex >= ACADEMIC_YEAR_START_MONTH
            ? this.monthYear
            : this.monthYear - 1,
        )
      : getAcademicYear(currentAcademicYearStart())
  }

  get groups(): Client[] {
    return this.clients.filter((client) => client.kind === 'group')
  }

  get teachers(): Client[] {
    return this.clients.filter((client) => client.kind === 'teacher')
  }

  init(): void {
    if (this.initialized || typeof window === 'undefined') return
    this.initialized = true
    window.addEventListener('popstate', () => this.hydrateFromUrl())
    void this.loadClients()
  }

  hydrateFromUrl(): void {
    if (typeof window === 'undefined') return
    const params = new SvelteURLSearchParams(window.location.search)
    const hasState =
      params.has('view') ||
      params.has('client') ||
      params.has('teacher') ||
      params.has('month') ||
      params.has('year') ||
      params.has('semester') ||
      params.has('discipline') ||
      params.has('group')

    const view = params.get('view')
    this.view = view === 'discipline' || view === 'hours' ? view : 'table'

    const month = parseMonth(params.get('month'))
    if (month) {
      this.monthYear = month.year
      this.monthIndex = month.monthIndex
    }

    const clientName = params.get('client')
    const clientKind = params.get('kind')
    this.pendingClientName = null
    this.pendingClientKind = null

    if (clientName) {
      if (isClientKind(clientKind)) {
        this.tableClient = { name: clientName, kind: clientKind }
      } else {
        this.pendingClientName = clientName
        this.tableClient = null
      }
    } else if (hasState) {
      this.tableClient = null
    } else {
      this.tableClient = this.readLastClient()
    }

    const teacher = params.get('teacher')
    if (teacher) {
      this.disciplineTeacher = teacher
    } else if (params.get('view') === 'discipline') {
      this.disciplineTeacher = ''
    } else if (!this.disciplineTeacher) {
      this.disciplineTeacher = readStorage(LAST_TEACHER_KEY) ?? ''
    }

    const year = Number(params.get('year'))
    if (
      Number.isFinite(year) &&
      this.academicYears.some((item) => item.startYear === year)
    ) {
      this.disciplineYear = year
    } else if (view === 'discipline' || view === 'hours') {
      this.disciplineYear = currentAcademicYearStart()
    }

    const semester = params.get('semester')
    if (semester === 'all') {
      this.hoursSemester = 'all'
    } else {
      const parsed = Number(semester)
      this.hoursSemester =
        parsed === 1 || parsed === 2 ? parsed : currentSemester()
    }

    const discipline = params.get('discipline')
    this.disciplineName = discipline ?? ''
    this.disciplineGroup = params.get('group') ?? ''

    const theme = params.get('theme')
    if (theme === 'light' || theme === 'dark' || theme === 'system') {
      // A URL theme is a one-off override; it must not rewrite the saved choice.
      this.theme = theme
      this.applyTheme()
    }

    if (this.clients.length > 0) this.validateSelections()
  }

  async loadClients(force = false): Promise<void> {
    this.clientsLoading = true
    this.clientsError = null
    try {
      const data = await getClients(force)
      this.clients = [
        ...data.groups
          .map((name): Client => ({ name, kind: 'group' }))
          .sort((a, b) => a.name.localeCompare(b.name, 'ru')),
        ...data.teachers
          .map((name): Client => ({ name, kind: 'teacher' }))
          .sort((a, b) => a.name.localeCompare(b.name, 'ru')),
      ]
      this.validateSelections()
    } catch (error) {
      this.clientsError = errorMessage(error)
    } finally {
      this.clientsLoading = false
    }
  }

  private validateSelections(): void {
    if (this.pendingClientName) {
      const found = this.findClient(
        this.pendingClientName,
        this.pendingClientKind,
      )
      if (found) {
        this.tableClient = found
        this.saveLastClient(found)
      }
      this.pendingClientName = null
      this.pendingClientKind = null
    }

    if (
      this.tableClient &&
      !this.clients.some(
        (client) =>
          client.name === this.tableClient?.name &&
          client.kind === this.tableClient?.kind,
      )
    ) {
      this.tableClient = null
    }

    if (
      this.disciplineTeacher &&
      !this.clients.some(
        (client) =>
          client.kind === 'teacher' &&
          client.name === this.disciplineTeacher,
      )
    ) {
      this.disciplineTeacher = ''
      this.disciplineName = ''
      this.disciplineGroup = ''
    }
  }

  private findClient(
    name: string,
    kind: ClientKind | null,
  ): Client | undefined {
    const matches = this.clients.filter((client) => client.name === name)
    if (matches.length === 0) return undefined
    if (kind) return matches.find((client) => client.kind === kind)
    return matches[0]
  }

  private readLastClient(): Client | null {
    const raw = readStorage(LAST_CLIENT_KEY)
    if (!raw) return null
    try {
      const parsed = JSON.parse(raw) as { name?: string; kind?: string }
      if (parsed.name && isClientKind(parsed.kind ?? null)) {
        return { name: parsed.name, kind: parsed.kind as ClientKind }
      }
    } catch {
      // Ignore malformed storage.
    }
    return null
  }

  private saveLastClient(client: Client): void {
    writeStorage(LAST_CLIENT_KEY, JSON.stringify(client))
  }

  setView(view: View): void {
    if (this.view === view) return
    this.view = view
    this.syncUrl(true)
  }

  setTableClient(client: Client | null): void {
    this.tableClient = client
    this.pendingClientName = null
    this.pendingClientKind = null
    if (client) this.saveLastClient(client)
    else removeStorage(LAST_CLIENT_KEY)
  }

  setMonth(year: number, monthIndex: number): void {
    this.monthYear = year
    this.monthIndex = monthIndex
  }

  prevMonth(): void {
    if (this.monthIndex === 0) {
      this.monthYear -= 1
      this.monthIndex = 11
    } else {
      this.monthIndex -= 1
    }
  }

  nextMonth(): void {
    if (this.monthIndex === 11) {
      this.monthYear += 1
      this.monthIndex = 0
    } else {
      this.monthIndex += 1
    }
  }

  goToCurrentMonth(): void {
    const now = currentMonth()
    this.monthYear = now.year
    this.monthIndex = now.monthIndex
  }

  setDisciplineTeacher(name: string): void {
    if (this.disciplineTeacher === name) return
    this.disciplineTeacher = name
    this.disciplineName = ''
    this.disciplineGroup = ''
    if (name) writeStorage(LAST_TEACHER_KEY, name)
    else removeStorage(LAST_TEACHER_KEY)
  }

  setDisciplineYear(year: number): void {
    if (this.disciplineYear === year) return
    this.disciplineYear = year
    this.disciplineName = ''
    this.disciplineGroup = ''
  }

  setDisciplineName(name: string): void {
    if (this.disciplineName === name) return
    this.disciplineName = name
    this.disciplineGroup = ''
  }

  setDisciplineGroup(group: string): void {
    this.disciplineGroup = group
  }

  setHoursSemester(semester: SemesterSelection): void {
    this.hoursSemester = semester
  }

  syncUrl(push = false): void {
    if (typeof window === 'undefined') return

    const params = new SvelteURLSearchParams()
    if (this.view === 'discipline') {
      params.set('view', 'discipline')
      if (this.disciplineTeacher) {
        params.set('teacher', this.disciplineTeacher)
        params.set('year', String(this.disciplineYear))
      }
      if (this.disciplineName) params.set('discipline', this.disciplineName)
      if (this.disciplineGroup) params.set('group', this.disciplineGroup)
    } else if (this.view === 'hours') {
      params.set('view', 'hours')
      if (this.disciplineTeacher) {
        params.set('teacher', this.disciplineTeacher)
        params.set('year', String(this.disciplineYear))
      }
      params.set('semester', String(this.hoursSemester))
    } else {
      params.set('view', 'table')
      if (this.tableClient) {
        params.set('client', this.tableClient.name)
        params.set('kind', this.tableClient.kind)
      }
      params.set(
        'month',
        `${this.monthYear}-${String(this.monthIndex + 1).padStart(2, '0')}`,
      )
    }

    const query = params.toString()
    const next = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`
    if (next === current) return

    if (push) window.history.pushState(null, '', next)
    else window.history.replaceState(null, '', next)
  }

  initTheme(): void {
    if (typeof window === 'undefined') return
    const stored = readStorage(THEME_KEY)
    this.theme =
      stored === 'light' || stored === 'dark' || stored === 'system'
        ? stored
        : 'system'
    this.mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    this.mediaQuery.addEventListener('change', () => this.applyTheme())
    this.applyTheme()
  }

  setTheme(theme: Theme): void {
    this.theme = theme
    writeStorage(THEME_KEY, theme)
    this.applyTheme()
  }

  cycleTheme(): void {
    const next: Theme =
      this.theme === 'system'
        ? 'light'
        : this.theme === 'light'
          ? 'dark'
          : 'system'
    this.setTheme(next)
  }

  private applyTheme(): void {
    if (typeof window === 'undefined') return
    const resolved =
      this.theme === 'system'
        ? this.mediaQuery?.matches
          ? 'dark'
          : 'light'
        : this.theme
    this.resolvedTheme = resolved
    document.documentElement.dataset.theme = resolved
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) {
      meta.setAttribute('content', resolved === 'dark' ? '#0b1120' : '#4f46e5')
    }
  }
}

export const app = new AppState()
