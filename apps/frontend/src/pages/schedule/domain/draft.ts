import type { ReadScheduleQuery } from '../graphql/__generated__/ReadSchedule.generated'

export type Schedule = ReadScheduleQuery['schedule']
export type Employee = Schedule['employees'][number]
export type ShiftTemplate = Schedule['templates'][number]

export interface CellAddress {
  employeeId: string
  date: string
}

export interface ShiftValue {
  startMinute: number
  endMinute: number
  templateId: string | null
}

export interface CellChange {
  address: CellAddress
  shift: ShiftValue | null
}

export type Draft = ReadonlyMap<string, CellChange>
export type Assignments = ReadonlyMap<string, ShiftValue>

const maxPendingCells = 500

export function cellKey(address: CellAddress): string {
  return address.date + ':' + address.employeeId
}

export function templateShift(template: ShiftTemplate): ShiftValue {
  return { templateId: template.id, startMinute: template.startMinute, endMinute: template.endMinute }
}

export function savedAssignments(shifts: Schedule['shifts']): Assignments {
  return new Map(
    shifts.map((shift) => [
      cellKey(shift),
      { startMinute: shift.startMinute, endMinute: shift.endMinute, templateId: shift.templateId ?? null }
    ])
  )
}

export function displayedAssignments(saved: Assignments, draft: Draft, days: readonly string[]): Assignments {
  const displayed = new Map(saved)
  const visibleDates = new Set(days)

  for (const change of draft.values()) {
    if (!visibleDates.has(change.address.date)) continue

    const key = cellKey(change.address)

    if (change.shift) displayed.set(key, change.shift)
    else displayed.delete(key)
  }

  return displayed
}

function matchesSaved(saved: ShiftValue | undefined, shift: ShiftValue | null): boolean {
  return (
    saved?.startMinute === shift?.startMinute &&
    saved?.endMinute === shift?.endMinute &&
    saved?.templateId === shift?.templateId
  )
}

export function applyDraft(draft: Draft, saved: Assignments, changes: readonly CellChange[]): Draft | null {
  const next = new Map(draft)

  for (const change of changes) {
    const key = cellKey(change.address)
    if (matchesSaved(saved.get(key), change.shift)) next.delete(key)
    else next.set(key, change)
  }

  return next.size <= maxPendingCells ? next : null
}

export function reconcileDraft(draft: Draft, saved: Assignments, days: readonly string[]): Draft {
  const visibleDates = new Set(days)
  const next = new Map(draft)

  for (const [key, change] of draft) {
    if (visibleDates.has(change.address.date) && matchesSaved(saved.get(key), change.shift)) next.delete(key)
  }

  return next.size === draft.size ? draft : next
}

export function sampleShiftChanges(
  days: readonly string[],
  employeeIds: readonly string[],
  templates: readonly ShiftTemplate[],
  assignments: Assignments,
  draft: Draft
): CellChange[] {
  const shifts = templates.map(templateShift)
  const changes: CellChange[] = []
  if (!shifts.length) return changes

  for (const [dayIndex, date] of days.entries()) {
    for (const [employeeIndex, employeeId] of employeeIds.entries()) {
      const address = { employeeId, date }
      const key = cellKey(address)
      const shift = shifts[(dayIndex + employeeIndex) % shifts.length]

      if (shift && !assignments.has(key) && !draft.has(key)) changes.push({ address, shift })
    }
  }

  return changes
}

export function coverageByDay(
  assignments: Assignments,
  days: readonly string[],
  employeeIds: readonly string[]
): ReadonlyMap<string, number> {
  return new Map(
    days.map((date) => {
      const count = employeeIds.reduce(
        (total, employeeId) => total + Number(assignments.has(cellKey({ date, employeeId }))),
        0
      )
      return [date, count]
    })
  )
}

export function quickTargets(
  date: string,
  employeeIds: readonly string[],
  selected: Iterable<CellAddress>,
  assignments: Assignments
): CellAddress[] {
  const visibleIds = new Set(employeeIds)
  const selectedForDay = Array.from(selected).filter((cell) => cell.date === date && visibleIds.has(cell.employeeId))

  return selectedForDay.length
    ? selectedForDay
    : employeeIds.map((employeeId) => ({ date, employeeId })).filter((cell) => !assignments.has(cellKey(cell)))
}

export function rectangle(
  from: CellAddress,
  to: CellAddress,
  employeeIds: readonly string[],
  days: readonly string[]
): CellAddress[] {
  const rowA = employeeIds.indexOf(from.employeeId)
  const rowB = employeeIds.indexOf(to.employeeId)
  const dayA = days.indexOf(from.date)
  const dayB = days.indexOf(to.date)

  if (Math.min(rowA, rowB, dayA, dayB) < 0) return [to]

  const rows = employeeIds.slice(Math.min(rowA, rowB), Math.max(rowA, rowB) + 1)
  const dates = days.slice(Math.min(dayA, dayB), Math.max(dayA, dayB) + 1)

  return rows.flatMap((employeeId) => dates.map((date) => ({ employeeId, date })))
}
