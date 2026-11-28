import { invalidScheduleInput } from './schedule-error.js'

const DAY_MS = 86_400_000
const MINUTES_PER_DAY = 1_440
const MAX_CHANGES = 500

export enum ShiftChangeAction {
  UPSERT = 'UPSERT',
  CLEAR = 'CLEAR'
}

interface RequestedChange {
  action: ShiftChangeAction
  employeeId: string
  date: string
  templateId?: string | null
  startMinute?: number | null
  endMinute?: number | null
}

interface Cell {
  employeeId: string
  date: Date
}

export type ScheduleChange = Cell &
  (
    | { kind: 'clear' }
    | { kind: 'template'; templateId: string }
    | { kind: 'custom'; startMinute: number; endMinute: number }
  )

function parseDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) {
    throw invalidScheduleInput('Use a valid calendar date in YYYY-MM-DD format.')
  }

  const date = new Date(value + 'T00:00:00.000Z')

  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw invalidScheduleInput('Use a valid calendar date in YYYY-MM-DD format.')
  }

  return date
}

export function parseRange(from: string, to: string): { start: Date; end: Date } {
  const start = parseDate(from)
  const last = parseDate(to)
  const end = new Date(last.getTime() + DAY_MS)

  if (end <= start || end.getTime() - start.getTime() > 31 * DAY_MS) {
    throw invalidScheduleInput('A schedule range must contain between 1 and 31 dates.')
  }

  return { start, end }
}

export function validateRevision(revision: number): void {
  if (!Number.isInteger(revision) || revision < 0) {
    throw invalidScheduleInput('Use a nonnegative schedule revision.')
  }
}

function isMinute(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < MINUTES_PER_DAY
}

function isIdentifier(value: string): boolean {
  return value.trim() !== '' && !value.includes('\0')
}

function parseChange(change: RequestedChange, date: Date): ScheduleChange {
  const { action, employeeId, templateId, startMinute, endMinute } = change
  const cell = { employeeId, date }

  if (!isIdentifier(employeeId)) {
    throw invalidScheduleInput('Each cell change requires an employee ID.')
  }

  if (action === ShiftChangeAction.CLEAR) {
    if (templateId != null || startMinute != null || endMinute != null) {
      throw invalidScheduleInput('A clear change cannot include a shift template or times.')
    }

    return { kind: 'clear', ...cell }
  }

  if (templateId != null) {
    if (!isIdentifier(templateId) || startMinute != null || endMinute != null) {
      throw invalidScheduleInput('A template change requires a template ID without custom times.')
    }

    return { kind: 'template', ...cell, templateId }
  }

  if (!isMinute(startMinute) || !isMinute(endMinute) || startMinute === endMinute) {
    throw invalidScheduleInput('A custom shift requires different start and end minutes between 0 and 1439.')
  }

  return { kind: 'custom', ...cell, startMinute, endMinute }
}

export function parseChanges(changes: readonly RequestedChange[]): ScheduleChange[] {
  if (changes.length > MAX_CHANGES) {
    throw invalidScheduleInput('Save at most ' + MAX_CHANGES.toString() + ' cells at a time.')
  }

  const seen = new Set<string>()

  return changes.map((change) => {
    const date = parseDate(change.date)
    const key = change.date + '/' + change.employeeId

    if (seen.has(key)) {
      throw invalidScheduleInput('Each employee and date can appear only once in a save.')
    }

    seen.add(key)
    return parseChange(change, date)
  })
}
