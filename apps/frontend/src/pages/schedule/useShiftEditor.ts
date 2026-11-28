import { computed, ref, shallowRef, watch } from 'vue'
import type { ComputedRef } from 'vue'
import { formatTime, parseTime } from './domain/calendar.ts'
import { cellKey, quickTargets, templateShift } from './domain/draft.ts'
import type { Assignments, CellAddress, CellChange, ShiftTemplate, ShiftValue } from './domain/draft'
import { useCalendarSelection } from './useCalendarSelection.ts'

export type PickerAnchor = Pick<HTMLElement, 'focus' | 'getBoundingClientRect' | 'isConnected'>

interface Picker {
  anchor: PickerAnchor
  targets: readonly CellAddress[]
  day: string | null
  cell: CellAddress | null
  shift: ShiftValue | null
}

type DragSource = { kind: 'template'; template: ShiftTemplate } | { kind: 'shift'; cell: CellAddress }

export function useShiftEditor(
  employees: ComputedRef<readonly string[]>,
  days: ComputedRef<readonly string[]>,
  assignments: ComputedRef<Assignments>,
  locked: ComputedRef<boolean>,
  update: (changes: readonly CellChange[]) => boolean,
  focusCell: (cell: CellAddress) => void
) {
  const selection = useCalendarSelection(employees, days)
  const start = ref('09:00')
  const end = ref('17:00')
  const invalidTime = ref(false)
  const picker = shallowRef<Picker | null>(null)
  const dragSource = shallowRef<DragSource | null>(null)
  const moveSource = shallowRef<CellAddress | null>(null)
  const dragKind = computed(() => dragSource.value?.kind ?? null)
  const pickerEmployeeCount = computed(() => new Set(picker.value?.targets.map(({ employeeId }) => employeeId)).size)

  watch([start, end], () => {
    invalidTime.value = false
  })

  watch([days, employees], () => {
    picker.value = null
    moveSource.value = null
    dragSource.value = null
  })

  function useTimes(shift: ShiftValue): void {
    start.value = formatTime(shift.startMinute)
    end.value = formatTime(shift.endMinute)
  }

  function select(address: CellAddress, extend: boolean): void {
    selection.select(address, extend)
    if (extend || selection.selected.value.size !== 1) return

    const selectedCell = selection.selected.value.values().next().value
    const shift = selectedCell && assignments.value.get(cellKey(selectedCell))
    if (shift) useTimes(shift)
  }

  function openSelection(anchor: PickerAnchor): void {
    picker.value = { anchor, targets: [...selection.selected.value.values()], day: null, cell: null, shift: null }
  }

  function openCell(cell: CellAddress, anchor: PickerAnchor): void {
    if (!selection.selected.value.has(cellKey(cell))) selection.setSingle(cell)

    const shift = assignments.value.get(cellKey(cell)) ?? null
    picker.value = { anchor, targets: [...selection.selected.value.values()], day: null, cell, shift }
  }

  function openDay(day: string, anchor: PickerAnchor): void {
    const targets = quickTargets(day, employees.value, selection.selected.value.values(), assignments.value)
    picker.value = { anchor, targets, day, cell: null, shift: null }
  }

  function closePicker(restoreFocus = true): void {
    const anchor = picker.value?.anchor
    picker.value = null

    if (restoreFocus && anchor?.isConnected) anchor.focus()
  }

  function apply(targets: Iterable<CellAddress>, shift: ShiftValue | null): void {
    if (locked.value) return

    const changes = Array.from(targets, (address) => ({ address, shift }))
    const first = changes[0]

    if (!first || !update(changes)) return

    const activePicker = picker.value
    selection.clear()

    closePicker(Boolean(activePicker?.day))
    if (!activePicker?.day) focusCell(activePicker?.cell ?? first.address)
  }

  function applyTemplate(template: ShiftTemplate): void {
    apply(selection.selected.value.values(), templateShift(template))
  }

  function applyPickedTemplate(template: ShiftTemplate): void {
    if (picker.value) apply(picker.value.targets, templateShift(template))
  }

  function applyCustom(): void {
    if (!selection.selected.value.size) return

    const startMinute = parseTime(start.value)
    const endMinute = parseTime(end.value)

    if (startMinute === null || endMinute === null || startMinute === endMinute) {
      invalidTime.value = true
      return
    }

    apply(selection.selected.value.values(), { templateId: null, startMinute, endMinute })
  }

  function editPicked(): boolean {
    const current = picker.value
    const cell = current?.cell

    if (!current?.shift || !cell) return false

    selection.setSingle(cell)
    useTimes(current.shift)
    closePicker(false)
    return true
  }

  function clearPickerShift(): void {
    const cell = picker.value?.cell
    if (cell) apply([cell], null)
  }

  function clearSelection(): void {
    apply(selection.selected.value.values(), null)
  }

  function deselect(): void {
    const focused = selection.selected.value.values().next().value
    selection.clear()

    if (focused) focusCell(focused)
  }

  function beginMove(): void {
    const current = picker.value
    const cell = current?.cell
    if (!current?.shift || !cell) return

    moveSource.value = cell
    closePicker(false)
    focusCell(cell)
  }

  function move(from: CellAddress, to: CellAddress): void {
    if (locked.value || assignments.value.has(cellKey(to))) return

    const shift = assignments.value.get(cellKey(from))
    if (!shift) return

    const accepted = update([
      { address: from, shift: null },
      { address: to, shift }
    ])
    if (!accepted) return

    moveSource.value = null
    selection.clear()
    focusCell(to)
  }

  function finishMove(destination: CellAddress): void {
    if (moveSource.value) move(moveSource.value, destination)
  }

  function cancelMove(): void {
    moveSource.value = null
  }

  function dragTemplate(template: ShiftTemplate): void {
    dragSource.value = { kind: 'template', template }
  }

  function dragShift(cell: CellAddress): void {
    dragSource.value = { kind: 'shift', cell }
  }

  function stopDrag(): void {
    dragSource.value = null
  }

  function drop(cell: CellAddress): void {
    const source = dragSource.value
    stopDrag()

    if (!source) return
    if (source.kind === 'template') apply([cell], templateShift(source.template))
    else move(source.cell, cell)
  }

  return {
    ...selection,
    select,
    start,
    end,
    invalidTime,
    picker,
    moveSource,
    dragKind,
    pickerEmployeeCount,
    deselect,
    openSelection,
    openCell,
    openDay,
    closePicker,
    applyTemplate,
    applyPickedTemplate,
    applyCustom,
    editPicked,
    clearSelection,
    clearPickerShift,
    beginMove,
    finishMove,
    cancelMove,
    dragTemplate,
    dragShift,
    stopDrag,
    drop
  }
}
