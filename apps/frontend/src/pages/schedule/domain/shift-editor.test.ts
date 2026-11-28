import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { TestContext } from 'node:test'
import { computed, effectScope } from 'vue'
import { cellKey } from './draft.ts'
import type { CellAddress, CellChange, ShiftTemplate, ShiftValue } from './draft'
import { useShiftEditor } from '../useShiftEditor.ts'

const first = { employeeId: 'first', date: '2026-06-01' }
const firstNextDay = { employeeId: 'first', date: '2026-06-02' }
const second = { employeeId: 'second', date: '2026-06-01' }
const template: ShiftTemplate = { id: 'morning', kind: 'MORNING', startMinute: 420, endMinute: 900 }
const secondShift: ShiftValue = { templateId: null, startMinute: 720, endMinute: 1200 }

const anchor = {
  isConnected: true,
  focus() {
    throw new Error('Expected focus to stay on the calendar grid')
  },
  getBoundingClientRect() {
    throw new Error('Layout is outside the shift editor')
  }
}

function createEditor(context: TestContext, accepted = true) {
  const employees = computed(() => [first.employeeId, second.employeeId])
  const days = computed(() => [first.date, firstNextDay.date])
  const assignments = computed(() => new Map([[cellKey(second), secondShift]]))
  const locked = computed(() => false)
  const writes: CellChange[][] = []
  const focus: CellAddress[] = []
  const scope = effectScope()
  const editor = scope.run(() =>
    useShiftEditor(
      employees,
      days,
      assignments,
      locked,
      (changes) => {
        writes.push([...changes])
        return accepted
      },
      (cell) => {
        focus.push(cell)
      }
    )
  )

  assert.ok(editor)
  context.after(() => {
    scope.stop()
  })

  return { editor, writes, focus }
}

await test('a template chosen from a selected cell applies to the selection and counts employees once', (context) => {
  const { editor, writes, focus } = createEditor(context)
  editor.select(first, false)
  editor.select(firstNextDay, false)
  editor.openCell(firstNextDay, anchor)

  assert.equal(editor.pickerEmployeeCount.value, 1)
  assert.deepEqual(editor.picker.value?.targets, [first, firstNextDay])

  editor.applyPickedTemplate(template)

  const shift = { templateId: template.id, startMinute: template.startMinute, endMinute: template.endMinute }
  assert.deepEqual(writes, [
    [
      { address: first, shift },
      { address: firstNextDay, shift }
    ]
  ])
  assert.deepEqual(focus, [firstNextDay])
  assert.equal(editor.selected.value.size, 0)
})

await test('cell picker edit, clear, and move use the originating cell', (context) => {
  const { editor, writes, focus } = createEditor(context)
  editor.select(first, false)
  editor.select(second, false)
  editor.openCell(second, anchor)

  assert.ok(editor.editPicked())
  assert.deepEqual([...editor.selected.value.values()], [second])
  assert.equal(editor.start.value, '12:00')
  assert.equal(editor.end.value, '20:00')

  editor.select(first, false)
  editor.openCell(second, anchor)
  editor.clearPickerShift()
  assert.deepEqual(writes.at(-1), [{ address: second, shift: null }])
  assert.deepEqual(focus.at(-1), second)

  editor.select(first, false)
  editor.select(second, false)
  editor.openCell(second, anchor)
  editor.beginMove()
  editor.finishMove(first)

  assert.deepEqual(writes.at(-1), [
    { address: second, shift: null },
    { address: first, shift: secondShift }
  ])
  assert.deepEqual(focus.slice(-2), [second, first])
})

await test('an unaccepted batch preserves selection, picker, and focus', (context) => {
  const { editor, focus } = createEditor(context, false)
  editor.select(first, false)
  editor.select(second, false)
  editor.openCell(second, anchor)

  editor.applyPickedTemplate(template)

  assert.deepEqual([...editor.selected.value.values()], [first, second])
  assert.equal(editor.picker.value?.cell, second)
  assert.deepEqual(focus, [])
})

await test('reducing a selection to one assigned cell shows that cell’s times', (context) => {
  const { editor } = createEditor(context)
  editor.select(first, false)
  editor.select(second, false)
  editor.select(first, false)

  assert.deepEqual([...editor.selected.value.values()], [second])
  assert.equal(editor.start.value, '12:00')
  assert.equal(editor.end.value, '20:00')
})

await test('deselect, toolbar clear, and template shortcut restore focus to a surviving cell', (context) => {
  const { editor, focus } = createEditor(context)
  editor.select(first, false)
  editor.deselect()

  editor.select(second, false)
  editor.clearSelection()

  editor.select(firstNextDay, false)
  editor.applyTemplate(template)

  assert.deepEqual(focus, [first, second, firstNextDay])
  assert.equal(editor.selected.value.size, 0)
})

await test('move mode blocks conflicting edits and leaves an invalid destination untouched', (context) => {
  const { editor, writes, focus } = createEditor(context)
  editor.openCell(second, anchor)
  editor.beginMove()
  editor.clearSelection()
  editor.applyTemplate(template)
  editor.openDay(first.date, anchor)
  editor.finishMove(second)

  assert.deepEqual(writes, [])
  assert.equal(editor.picker.value, null)
  assert.deepEqual(editor.moveSource.value, second)
  assert.ok(editor.editingLocked.value)

  editor.finishMove(first)
  assert.deepEqual(writes, [
    [
      { address: second, shift: null },
      { address: first, shift: secondShift }
    ]
  ])
  assert.equal(editor.moveSource.value, null)
  assert.deepEqual(focus, [second, first])
})

await test('closing a cell picker or cancelling a move restores the navigable grid cell', (context) => {
  const { editor, writes, focus } = createEditor(context)
  editor.openCell(second, anchor)
  editor.closePicker()
  editor.openCell(second, anchor)
  editor.beginMove()
  editor.cancelMove()

  assert.equal(editor.moveSource.value, null)
  assert.deepEqual(writes, [])
  assert.deepEqual(focus, [second, second, second])
})
