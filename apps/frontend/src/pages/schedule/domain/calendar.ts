export type CalendarMode = 'week' | 'month'
export type CalendarLocale = 'ru' | 'en'

export interface CalendarRange {
  from: string
  to: string
  days: readonly string[]
}

export function sameCalendarRange(first: CalendarRange, second: CalendarRange): boolean {
  return first.from === second.from && first.to === second.to
}

const datePattern = /^\d{4}-\d\d-\d\d$/
const lastCalendarDay = new Date('9999-12-31T00:00:00.000Z')

export function today(): string {
  const date = new Date()
  return [date.getFullYear(), twoDigits(date.getMonth() + 1), twoDigits(date.getDate())].join('-')
}

export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !datePattern.test(value) || value.startsWith('0000')) return false

  const date = toDate(value)
  return Number.isFinite(date.getTime()) && dateKey(date) === value
}

export function calendarRange(anchor: string, mode: CalendarMode): CalendarRange {
  const start = toDate(anchor)
  const end = toDate(anchor)

  if (mode === 'week') {
    start.setUTCDate(start.getUTCDate() - mondayOffset(start))
    end.setTime(start.getTime())
    end.setUTCDate(start.getUTCDate() + 6)
    if (end > lastCalendarDay) end.setTime(lastCalendarDay.getTime())
  } else {
    start.setUTCDate(1)
    end.setUTCMonth(end.getUTCMonth() + 1, 0)
  }

  const days: string[] = []
  const cursor = new Date(start)

  while (cursor <= end) {
    days.push(dateKey(cursor))
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }

  return { from: dateKey(start), to: dateKey(end), days }
}

export function movePeriod(anchor: string, mode: CalendarMode, direction: -1 | 1): string {
  const date = toDate(anchor)

  if (mode === 'week') {
    date.setUTCDate(date.getUTCDate() + direction * 7)
    if (date > lastCalendarDay) date.setUTCDate(date.getUTCDate() - mondayOffset(date))
  } else {
    date.setUTCMonth(date.getUTCMonth() + direction, 1)
  }

  const next = dateKey(date)
  return isCalendarDate(next) ? next : anchor
}

export function formatPeriod(range: CalendarRange, mode: CalendarMode, locale: CalendarLocale): string {
  const from = toDate(range.from)
  const to = toDate(range.to)

  if (mode === 'month') {
    return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(from)
  }

  const currentYear = new Date().getFullYear()
  const formatter = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
    ...(from.getUTCFullYear() !== currentYear || to.getUTCFullYear() !== currentYear ? { year: 'numeric' } : {})
  })
  return formatter.formatRange(from, to)
}

export function formatDayLabel(value: string, locale: CalendarLocale): string {
  return dateLabelFormatter(locale).format(toDate(value))
}

function dateLabelFormatter(locale: CalendarLocale): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  })
}

export function formatCalendarDays(days: readonly string[], locale: CalendarLocale) {
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' })
  const fullDate = dateLabelFormatter(locale)

  return days.map((key) => {
    const date = toDate(key)
    return { key, weekday: weekday.format(date), day: date.getUTCDate(), full: fullDate.format(date) }
  })
}

export function parseTime(value: string): number | null {
  if (!/^\d\d:\d\d$/.test(value)) return null

  const hours = Number(value.slice(0, 2))
  const minutes = Number(value.slice(3))

  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null
}

export function formatTime(minute: number): string {
  return twoDigits(Math.floor(minute / 60)) + ':' + twoDigits(minute % 60)
}

export function formatShiftTime(start: number, end: number, compact = false): string {
  const shorten = compact && start % 60 === 0 && end % 60 === 0

  return shorten ? twoDigits(start / 60) + ' - ' + twoDigits(end / 60) : formatTime(start) + ' - ' + formatTime(end)
}

export function shiftDuration(start: number, end: number): number {
  return (end - start + 1440) % 1440
}

function toDate(value: string): Date {
  return new Date(value + 'T00:00:00.000Z')
}

function dateKey(value: Date): string {
  return value.toISOString().slice(0, 10)
}

function mondayOffset(date: Date): number {
  return (date.getUTCDay() + 6) % 7
}

function twoDigits(value: number): string {
  return String(value).padStart(2, '0')
}
