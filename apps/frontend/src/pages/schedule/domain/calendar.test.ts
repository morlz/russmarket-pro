import assert from 'node:assert/strict'
import { test } from 'node:test'
import { calendarRange, isCalendarDate, movePeriod, parseTime, shiftDuration } from './calendar.ts'
import {
  applyDraft,
  cellKey,
  coverageByDay,
  displayedAssignments,
  quickTargets,
  reconcileDraft,
  rectangle,
  sampleShiftChanges
} from './draft.ts'
import type { CellAddress, CellChange, Draft, ShiftTemplate, ShiftValue } from './draft'

const first = { employeeId: 'first', date: '2026-06-01' }
const second = { employeeId: 'second', date: '2026-06-01' }
const otherPeriod = { employeeId: 'first', date: '2026-06-08' }
const morning = { templateId: 'morning', startMinute: 420, endMinute: 900 }
const evening = { templateId: 'evening', startMinute: 900, endMinute: 1380 }

await test('weeks start on Monday and include dates spanning years', () => {
  const range = calendarRange('2026-01-01', 'week')
  assert.equal(range.from, '2025-12-29')
  assert.equal(range.to, '2026-01-04')
  assert.equal(range.days.length, 7)
})

await test('month arithmetic includes leap day and avoids rollover from the 31st', () => {
  const range = calendarRange('2028-02-29', 'month')
  assert.equal(range.from, '2028-02-01')
  assert.equal(range.to, '2028-02-29')
  assert.equal(range.days.length, 29)
  assert.equal(movePeriod('2026-01-31', 'month', 1), '2026-02-01')
  assert.equal(isCalendarDate('2026-02-29'), false)
  assert.equal(isCalendarDate('2028-02-29'), true)
  assert.equal(isCalendarDate('0000-01-01'), false)
  assert.equal(calendarRange('0001-01-01', 'week').from, '0001-01-01')
  assert.equal(movePeriod('0001-01-01', 'week', -1), '0001-01-01')
  assert.equal(movePeriod('0001-01-15', 'month', -1), '0001-01-15')
  assert.equal(calendarRange('9999-12-31', 'week').to, '9999-12-31')
  assert.equal(calendarRange('9999-12-31', 'week').days.length, 5)
  assert.equal(movePeriod('9999-12-26', 'week', 1), '9999-12-27')
  assert.equal(movePeriod('9999-12-27', 'week', 1), '9999-12-27')
  assert.equal(movePeriod('9999-12-15', 'month', 1), '9999-12-15')
})

await test('time helpers validate exact local values and calculate overnight hours', () => {
  assert.equal(parseTime('00:00'), 0)
  assert.equal(parseTime('23:59'), 1439)
  assert.equal(parseTime('24:00'), null)
  assert.equal(parseTime('09:60'), null)
  assert.equal(parseTime('9:30'), null)
  assert.equal(shiftDuration(1320, 360), 480)
})

await test('draft edits stay across periods and reverting a saved cell removes a pending edit', () => {
  const pending: Draft = new Map([[cellKey(otherPeriod), { address: otherPeriod, shift: morning }]])
  const baseline = new Map<string, ShiftValue>([[cellKey(first), morning]])
  const edited = applyDraft(pending, baseline, [
    { address: first, shift: null },
    { address: second, shift: evening }
  ])
  assert.ok(edited)

  const visible = displayedAssignments(baseline, edited, [first.date])
  assert.equal(visible.has(cellKey(first)), false)
  assert.deepEqual(visible.get(cellKey(second)), evening)
  assert.equal(visible.has(cellKey(otherPeriod)), false)
  assert.deepEqual(displayedAssignments(new Map(), edited, [otherPeriod.date]).get(cellKey(otherPeriod)), morning)

  const reverted = applyDraft(edited, baseline, [
    { address: first, shift: morning },
    { address: second, shift: null }
  ])
  assert.ok(reverted)
  assert.deepEqual([...reverted.values()], [...pending.values()])
})

await test('a batch over the pending limit is rejected without mutating the previous draft', () => {
  const full: CellChange[] = Array.from({ length: 500 }, (_, index) => ({
    address: { employeeId: `employee-${index}`, date: first.date },
    shift: morning
  }))
  const draft = applyDraft(new Map(), new Map(), full)
  assert.ok(draft)
  assert.equal(draft.size, 500)

  const extra = { address: second, shift: evening }
  const result = applyDraft(draft, new Map(), [extra])
  assert.equal(result, null)
  assert.equal(draft.size, 500)
  assert.equal(draft.has(cellKey(second)), false)

  const oldCell = full[0]?.address
  assert.ok(oldCell)

  const replacement = applyDraft(draft, new Map(), [extra, { address: oldCell, shift: null }])
  assert.ok(replacement)
  assert.equal(replacement.size, 500)
  assert.equal(replacement.get(cellKey(second))?.shift, evening)
})

await test('reconciliation removes only exact saved matches in the refreshed period', () => {
  const changedTemplate = { ...morning, templateId: null }
  const pending: Draft = new Map([
    [cellKey(first), { address: first, shift: null }],
    [cellKey(second), { address: second, shift: changedTemplate }],
    [cellKey(otherPeriod), { address: otherPeriod, shift: null }]
  ])
  const saved = new Map([[cellKey(second), morning]])
  const reconciled = reconcileDraft(pending, saved, [first.date])

  assert.equal(pending.size, 3)
  assert.equal(reconciled.has(cellKey(first)), false)
  assert.deepEqual(reconciled.get(cellKey(second)), pending.get(cellKey(second)))
  assert.deepEqual(reconciled.get(cellKey(otherPeriod)), pending.get(cellKey(otherPeriod)))
})

await test('date assignment prefers selected staff and fills only empty visible cells otherwise', () => {
  const visibleIds = ['first', 'second']
  const assigned = new Map([[cellKey(first), morning]])
  const hidden: CellAddress = { employeeId: 'hidden', date: first.date }

  assert.deepEqual(quickTargets(first.date, visibleIds, [otherPeriod, hidden], assigned), [second])
  assert.deepEqual(quickTargets(first.date, visibleIds, [otherPeriod, first, hidden], assigned), [first])
  assert.equal(coverageByDay(assigned, [first.date, otherPeriod.date], visibleIds).get(first.date), 1)
  assert.equal(coverageByDay(assigned, [first.date, otherPeriod.date], visibleIds).get(otherPeriod.date), 0)
})

await test('sample fill preserves saved shifts, pending shifts, and pending clears', () => {
  const nextDay = '2026-06-02'
  const days = [first.date, nextDay]
  const employees = [first.employeeId, second.employeeId]
  const templates: ShiftTemplate[] = [
    { id: morning.templateId, kind: 'MORNING', startMinute: morning.startMinute, endMinute: morning.endMinute },
    { id: evening.templateId, kind: 'EVENING', startMinute: evening.startMinute, endMinute: evening.endMinute }
  ]
  const saved = new Map([
    [cellKey(first), morning],
    [cellKey(second), morning]
  ])
  const clear = { address: first, shift: null }
  const pending = { address: { ...second, date: nextDay }, shift: evening }
  const draft = applyDraft(new Map(), saved, [clear, pending])
  assert.ok(draft)

  const visible = displayedAssignments(saved, draft, days)
  const changes = sampleShiftChanges(days, employees, templates, visible, draft)
  assert.deepEqual(changes, [{ address: { ...first, date: nextDay }, shift: evening }])
  assert.deepEqual(sampleShiftChanges(days, employees, [], visible, draft), [])

  const filled = applyDraft(draft, saved, changes)
  assert.ok(filled)
  const updated = displayedAssignments(saved, filled, days)
  assert.deepEqual(filled.get(cellKey(first)), clear)
  assert.deepEqual(filled.get(cellKey(pending.address)), pending)
  assert.deepEqual(updated.get(cellKey(second)), morning)
  assert.deepEqual(sampleShiftChanges(days, employees, templates, updated, filled), [])
})

await test('range selection contains every cell in the rectangle regardless of drag direction', () => {
  const days = [first.date, '2026-06-02']
  const employees = [first.employeeId, second.employeeId]
  const farCorner = { date: '2026-06-02', employeeId: second.employeeId }
  assert.deepEqual(rectangle(first, farCorner, employees, days), rectangle(farCorner, first, employees, days))
  assert.equal(rectangle(first, farCorner, employees, days).length, 4)
})
