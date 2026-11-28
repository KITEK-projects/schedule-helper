import { describe, expect, it } from 'vitest'
import {
  academicYearStart,
  filterSchedulesByAcademicYear,
  getAcademicYearForMonth,
  getAcademicYear,
  getMonthWeeks,
  isDateInAcademicYear,
  toIsoDate,
} from './academic'

describe('academic year', () => {
  it('starts on September 1', () => {
    expect(academicYearStart(new Date(2026, 7, 31, 12))).toBe(2025)
    expect(academicYearStart(new Date(2026, 8, 1, 12))).toBe(2026)
    expect(academicYearStart(new Date(2027, 0, 15, 12))).toBe(2026)
    expect(academicYearStart(new Date(2027, 6, 31, 12))).toBe(2026)
  })

  it('maps months to the correct academic year', () => {
    expect(getAcademicYearForMonth(2026, 8).startYear).toBe(2026)
    expect(getAcademicYearForMonth(2026, 11).startYear).toBe(2026)
    expect(getAcademicYearForMonth(2027, 0).startYear).toBe(2026)
    expect(getAcademicYearForMonth(2027, 6).startYear).toBe(2026)
    expect(getAcademicYearForMonth(2027, 7).startYear).toBe(2026)
    expect(getAcademicYearForMonth(2027, 8).startYear).toBe(2027)
  })

  it('builds the range and label', () => {
    const year = getAcademicYear(2026)
    expect(year.label).toBe('2026/27')
    expect(year.startDate).toBe('2026-09-01')
    expect(year.endDate).toBe('2027-07-31')
    expect(isDateInAcademicYear('2026-08-31', year)).toBe(false)
    expect(isDateInAcademicYear('2026-09-01', year)).toBe(true)
    expect(isDateInAcademicYear('2027-07-31', year)).toBe(true)
    expect(isDateInAcademicYear('2027-08-01', year)).toBe(false)
  })

  it('builds Monday–Sunday weeks for a month', () => {
    const weeks = getMonthWeeks(2026, 8)
    expect(weeks).toHaveLength(5)
    expect(weeks[0].startDate).toBe('2026-08-31')
    expect(weeks[0].days).toHaveLength(7)
    expect(weeks[0].days[0].weekday).toBe(0)
    expect(weeks[0].days[6].weekday).toBe(6)
    expect(weeks[0].days[6].date).toBe('2026-09-06')
    expect(weeks[4].endDate).toBe('2026-10-04')
    expect(weeks.flatMap((week) => week.days).some((day) => day.date === '2026-09-01' && day.inMonth)).toBe(true)
  })

  it('filters schedule days to the academic year', () => {
    const days = [
      { date: '2026-08-31' },
      { date: '2026-09-01' },
      { date: '2027-07-31' },
      { date: '2027-08-01' },
      { date: '2026-12-05' },
    ]
    expect(
      filterSchedulesByAcademicYear(days, getAcademicYear(2026)).map(
        (day) => day.date,
      ),
    ).toEqual(['2026-09-01', '2027-07-31', '2026-12-05'])
  })

  it('formats local dates without a UTC shift', () => {
    expect(toIsoDate(new Date(2026, 10, 28, 12))).toBe('2026-11-28')
  })
})
