export const ACADEMIC_YEAR_START_MONTH = 8 // September, 0-based
export const EARLIEST_ACADEMIC_YEAR = 2025

export interface AcademicYear {
  startYear: number
  label: string
  startDate: string
  endDate: string
}

export interface CalendarDay {
  date: string
  weekday: number // Monday = 0 … Sunday = 6
  day: number
  month: number
  inMonth: boolean
  isToday: boolean
  isWeekend: boolean
}

export interface CalendarWeek {
  startDate: string
  endDate: string
  days: CalendarDay[]
}

const DAY_MS = 24 * 60 * 60 * 1000

export function toIsoDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseIsoDate(value: string): Date {
  return new Date(`${value}T12:00:00`)
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

export function weekdayIndex(value: string): number {
  const date = parseIsoDate(value)
  return (date.getDay() + 6) % 7 // Monday = 0
}

export function todayIso(): string {
  return toIsoDate(new Date())
}

export function academicYearStart(date: Date): number {
  return date.getMonth() >= ACADEMIC_YEAR_START_MONTH
    ? date.getFullYear()
    : date.getFullYear() - 1
}

export function academicYearLabel(startYear: number): string {
  return `${startYear}/${String(startYear + 1).slice(-2)}`
}

export function getAcademicYear(startYear: number): AcademicYear {
  return {
    startYear,
    label: academicYearLabel(startYear),
    startDate: `${startYear}-09-01`,
    endDate: `${startYear + 1}-07-31`,
  }
}

export function getAcademicYearForDate(date: Date): AcademicYear {
  return getAcademicYear(academicYearStart(date))
}

export function getAcademicYearForMonth(
  year: number,
  monthIndex: number,
): AcademicYear {
  return getAcademicYear(
    monthIndex >= ACADEMIC_YEAR_START_MONTH ? year : year - 1,
  )
}

export function getAvailableAcademicYears(now = new Date()): AcademicYear[] {
  const currentStart = academicYearStart(now)
  const years: AcademicYear[] = []
  for (
    let startYear = EARLIEST_ACADEMIC_YEAR;
    startYear <= currentStart;
    startYear += 1
  ) {
    years.push(getAcademicYear(startYear))
  }
  return years.reverse()
}

export function isDateInAcademicYear(
  dateIso: string,
  year: AcademicYear,
): boolean {
  return dateIso >= year.startDate && dateIso <= year.endDate
}

export function filterSchedulesByAcademicYear<T extends { date: string }>(
  days: T[],
  year: AcademicYear,
): T[] {
  return days.filter((day) => isDateInAcademicYear(day.date, year))
}

export function getMonthWeeks(
  year: number,
  monthIndex: number,
): CalendarWeek[] {
  const first = new Date(year, monthIndex, 1, 12)
  const last = new Date(year, monthIndex + 1, 0, 12)
  const firstWeekday = (first.getDay() + 6) % 7
  const lastWeekday = (last.getDay() + 6) % 7
  const cursor = addDays(first, -firstWeekday)
  const end = addDays(last, 6 - lastWeekday)
  const today = todayIso()
  const weeks: CalendarWeek[] = []

  while (cursor.getTime() <= end.getTime()) {
    const days: CalendarDay[] = []
    for (let index = 0; index < 7; index += 1) {
      const date = addDays(cursor, index)
      const iso = toIsoDate(date)
      days.push({
        date: iso,
        weekday: index,
        day: date.getDate(),
        month: date.getMonth(),
        inMonth:
          date.getFullYear() === year && date.getMonth() === monthIndex,
        isToday: iso === today,
        isWeekend: index >= 5,
      })
    }
    weeks.push({
      startDate: days[0].date,
      endDate: days[6].date,
      days,
    })
    cursor.setDate(cursor.getDate() + 7)
  }

  return weeks
}

export function monthPrefix(year: number, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`
}

export function isSameMonth(
  dateIso: string,
  year: number,
  monthIndex: number,
): boolean {
  return dateIso.startsWith(monthPrefix(year, monthIndex))
}

export function differenceInDays(a: Date, b: Date): number {
  return Math.round((a.getTime() - b.getTime()) / DAY_MS)
}

export function currentMonth(): { year: number; monthIndex: number } {
  const now = new Date()
  return { year: now.getFullYear(), monthIndex: now.getMonth() }
}

export function currentAcademicYearStart(): number {
  return academicYearStart(new Date())
}
