import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseChanges, parseRange, ShiftChangeAction, validateRevision } from './schedule-input.js'

const invalidInput = { code: 'BAD_USER_INPUT' }
const cell = { employeeId: 'alina', date: '2028-02-29' }
const customShift = { action: ShiftChangeAction.UPSERT, ...cell, startMinute: 1380, endMinute: 360 }

await test('maps inclusive leap-month dates to a half-open UTC interval', () => {
  const { start, end } = parseRange('2028-02-01', '2028-02-29')

  assert.equal(start.toISOString(), '2028-02-01T00:00:00.000Z')
  assert.equal(end.toISOString(), '2028-03-01T00:00:00.000Z')
  assert.doesNotThrow(() => parseRange('2028-01-01', '2028-01-31'))
  assert.doesNotThrow(() => parseRange('2028-02-29', '2028-02-29'))
  assert.doesNotThrow(() => parseRange('9999-12-31', '9999-12-31'))
})

await test('rejects invalid dates, descending dates, and ranges longer than a calendar month', () => {
  assert.throws(() => parseRange('2027-02-29', '2027-03-01'), invalidInput)
  assert.throws(() => parseRange('0000-02-01', '0000-02-02'), invalidInput)
  assert.throws(() => parseRange('2028-01-01\n', '2028-01-02'), invalidInput)
  assert.throws(() => parseRange('2028-02-29', '2028-02-28'), invalidInput)
  assert.throws(() => parseRange('2028-01-01', '2028-02-01'), invalidInput)
})

await test('normalizes overnight, template, and clear edits without changing the starting date', () => {
  const changes = parseChanges([
    customShift,
    { action: ShiftChangeAction.UPSERT, ...cell, date: '2028-03-01', templateId: 'morning' },
    { action: ShiftChangeAction.CLEAR, ...cell, employeeId: 'timur' }
  ])

  assert.deepEqual(changes, [
    { kind: 'custom', employeeId: 'alina', date: new Date('2028-02-29'), startMinute: 1380, endMinute: 360 },
    { kind: 'template', employeeId: 'alina', date: new Date('2028-03-01'), templateId: 'morning' },
    { kind: 'clear', employeeId: 'timur', date: new Date('2028-02-29') }
  ])
})

await test('rejects duplicate cells, ambiguous changes, invalid times, and invalid revisions', () => {
  assert.throws(() => parseChanges([customShift, { action: ShiftChangeAction.CLEAR, ...cell }]), invalidInput)
  assert.throws(() => parseChanges([{ ...customShift, employeeId: '' }]), invalidInput)
  assert.throws(() => parseChanges([{ ...customShift, employeeId: 'alina\0' }]), invalidInput)
  assert.throws(() => parseChanges([{ ...cell, action: ShiftChangeAction.UPSERT, templateId: 'day\0' }]), invalidInput)
  assert.throws(() => parseChanges([{ ...customShift, templateId: 'day' }]), invalidInput)
  assert.throws(() => parseChanges([{ ...customShift, action: ShiftChangeAction.CLEAR }]), invalidInput)
  assert.throws(() => parseChanges([{ ...customShift, endMinute: null }]), invalidInput)
  assert.throws(() => parseChanges([{ ...customShift, endMinute: 1440 }]), invalidInput)
  assert.throws(() => parseChanges([{ ...customShift, endMinute: 1380 }]), invalidInput)
  assert.throws(() => parseChanges(Array.from({ length: 501 }, () => customShift)), invalidInput)
  assert.throws(() => {
    validateRevision(-1)
  }, invalidInput)
})
