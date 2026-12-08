import { parseIsoDate, weekdayIndex } from './academic'

const WEEKDAYS_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const WEEKDAYS_LONG = [
  'понедельник',
  'вторник',
  'среда',
  'четверг',
  'пятница',
  'суббота',
  'воскресенье',
]

const monthFormat = new Intl.DateTimeFormat('ru-RU', {
  month: 'long',
  year: 'numeric',
})
const monthShortFormat = new Intl.DateTimeFormat('ru-RU', {
  month: 'short',
})
const monthNameFormat = new Intl.DateTimeFormat('ru-RU', {
  month: 'long',
})
const dayFormat = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
})
const dateLongFormat = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})
const dateShortFormat = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})
const updatedFormat = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

export function weekdayShort(index: number): string {
  return WEEKDAYS_SHORT[index] ?? ''
}

export function weekdayLong(index: number): string {
  return WEEKDAYS_LONG[index] ?? ''
}

export function weekdayShortFromIso(dateIso: string): string {
  return weekdayShort(weekdayIndex(dateIso))
}

export function weekdayLongFromIso(dateIso: string): string {
  return weekdayLong(weekdayIndex(dateIso))
}

export function formatMonthYear(year: number, monthIndex: number): string {
  return capitalize(monthFormat.format(new Date(year, monthIndex, 1, 12)))
}

export function formatMonthShort(monthIndex: number): string {
  return monthShortFormat.format(new Date(2026, monthIndex, 1, 12))
}

export function formatMonthName(monthIndex: number): string {
  return capitalize(monthNameFormat.format(new Date(2026, monthIndex, 1, 12)))
}

export function formatDayNumber(dateIso: string): string {
  return dayFormat.format(parseIsoDate(dateIso))
}

export function formatDateLong(dateIso: string): string {
  const date = parseIsoDate(dateIso)
  return `${dateLongFormat.format(date)}, ${weekdayLongFromIso(dateIso)}`
}

export function formatDateShort(dateIso: string): string {
  return dateShortFormat.format(parseIsoDate(dateIso))
}

export function formatWeekRange(startIso: string, endIso: string): string {
  const start = parseIsoDate(startIso)
  const end = parseIsoDate(endIso)
  const sameMonth =
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth()
  const startLabel = sameMonth
    ? dayFormat.format(start)
    : `${dayFormat.format(start)} ${monthShortFormat.format(start)}`
  return `${startLabel} — ${dayFormat.format(end)} ${monthShortFormat.format(end)}`
}

export function formatUpdated(iso: string | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return `обновлено ${updatedFormat.format(date)}`
}

export function capitalize(value: string): string {
  if (!value) return value
  return value.charAt(0).toUpperCase() + value.slice(1)
}

export function plural(
  count: number,
  one: string,
  few: string,
  many: string,
): string {
  const abs = Math.abs(count) % 100
  const last = abs % 10
  if (abs > 10 && abs < 20) return many
  if (last > 1 && last < 5) return few
  if (last === 1) return one
  return many
}

export function formatClasses(count: number): string {
  return `${count} ${plural(count, 'занятие', 'занятия', 'занятий')}`
}

export function formatPair(number: number): string {
  return `${number} пара`
}

export function formatPairs(count: number): string {
  return `${count} ${plural(count, 'пара', 'пары', 'пар')}`
}
