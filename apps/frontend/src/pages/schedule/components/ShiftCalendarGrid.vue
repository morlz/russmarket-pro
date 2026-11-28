<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { formatShiftTime, shiftDuration } from '../domain/calendar'
import type { CalendarMode, formatCalendarDays } from '../domain/calendar'
import { cellKey } from '../domain/draft'
import type { Assignments, CellAddress, Employee, ShiftTemplate } from '../domain/draft'
import type { CalendarMessages } from '../locales/en'
import { formatDuration } from '../locales/useScheduleLocale'
import { useCalendarGridViewport } from '../useCalendarGridViewport'
import CalendarEmployee from './CalendarEmployee.vue'
import ShiftCalendarCells from './ShiftCalendarCells.vue'
import type { CalendarGridCell } from './calendar-grid-cell'

const props = defineProps<{
  text: CalendarMessages
  employees: readonly Employee[]
  days: ReturnType<typeof formatCalendarDays>
  mode: CalendarMode
  anchorDate: string
  assignments: Assignments
  selected: ReadonlyMap<string, CellAddress>
  coverage: ReadonlyMap<string, number>
  templates: readonly ShiftTemplate[]
  locked: boolean
  dragKind: 'template' | 'shift' | null
  moving: boolean
}>()

const emit = defineEmits<{
  select: [cell: CellAddress, extend: boolean]
  extend: [from: CellAddress, to: CellAddress]
  menu: [cell: CellAddress, anchor: HTMLElement]
  dayMenu: [day: string, anchor: HTMLElement]
  dragShift: [cell: CellAddress]
  dragEnd: []
  drop: [cell: CellAddress]
  move: [cell: CellAddress]
}>()

const { focusKey, focusCell, revealDate } = useCalendarGridViewport(
  () => props.anchorDate,
  () => props.mode
)
const dropKey = ref<string | null>(null)
const templateKinds = computed(() => new Map(props.templates.map(({ id, kind }) => [id, kind.toLowerCase()])))

const rows = computed(() =>
  props.employees.map((employee) => ({
    employee,
    cells: props.days.map((day): CalendarGridCell => {
      const address = { employeeId: employee.id, date: day.key }
      const key = cellKey(address)
      const shift = props.assignments.get(key)
      const time = shift ? formatShiftTime(shift.startMinute, shift.endMinute, true) : ''
      const duration = shift ? formatDuration(shiftDuration(shift.startMinute, shift.endMinute), props.text) : ''
      const detail = shift
        ? formatShiftTime(shift.startMinute, shift.endMinute) + ', ' + duration
        : props.text.emptyCell

      return {
        address,
        key,
        time,
        duration,
        tone: shift?.templateId ? (templateKinds.value.get(shift.templateId) ?? 'custom') : 'custom',
        assigned: !!shift,
        label: employee.fullName + ', ' + day.full + ', ' + detail
      }
    })
  }))
)

const tabKey = computed(() =>
  rows.value.some((row) => row.cells.some((cell) => cell.key === focusKey.value))
    ? focusKey.value
    : rows.value[0]?.cells[0]?.key
)

watch(
  () => props.dragKind,
  (kind) => {
    if (kind === null) dropKey.value = null
  }
)

function clickCell(event: MouseEvent, address: CellAddress): void {
  if (props.locked) return

  if (props.moving) emit('move', address)
  else emit('select', address, event.shiftKey)
}

function menu(event: Event, address: CellAddress): void {
  if (!props.locked && !props.moving && event.currentTarget instanceof HTMLElement) {
    emit('menu', address, event.currentTarget)
  }
}

function dateMenu(event: MouseEvent, date: string): void {
  if (event.currentTarget instanceof HTMLElement) emit('dayMenu', date, event.currentTarget)
}

defineExpose({ focusCell, revealDate })

function keydown(event: KeyboardEvent, row: number, day: number, current: CellAddress): void {
  if (event.key === 'Enter' || event.key === 'ContextMenu') {
    event.preventDefault()

    if (props.moving) emit('move', current)
    else menu(event, current)

    return
  }

  let nextRow = row
  let nextDay = day

  switch (event.key) {
    case 'ArrowUp':
      nextRow -= 1
      break
    case 'ArrowDown':
      nextRow += 1
      break
    case 'ArrowLeft':
      nextDay -= 1
      break
    case 'ArrowRight':
      nextDay += 1
      break
    case 'Home':
      nextDay = 0
      break
    case 'End':
      nextDay = props.days.length - 1
      break
    default:
      return
  }

  event.preventDefault()
  const next = rows.value[nextRow]?.cells[nextDay]

  if (!next) return
  if (event.shiftKey && !props.locked && !props.moving) emit('extend', current, next.address)
  void focusCell(next.address)
}

function startDrag(event: DragEvent, address: CellAddress): void {
  if (props.locked || !event.dataTransfer || !props.assignments.has(cellKey(address))) {
    event.preventDefault()
    return
  }

  event.dataTransfer.effectAllowed = 'move'
  event.dataTransfer.setData('text/plain', cellKey(address))
  emit('dragShift', address)
}

function canDrop(address: CellAddress): boolean {
  if (props.locked || props.moving || !props.dragKind) return false
  return props.dragKind === 'template' || !props.assignments.has(cellKey(address))
}

function dragOver(event: DragEvent, address: CellAddress): void {
  if (!canDrop(address)) return

  event.preventDefault()

  if (event.dataTransfer) event.dataTransfer.dropEffect = props.dragKind === 'template' ? 'copy' : 'move'

  const key = cellKey(address)
  if (dropKey.value !== key) dropKey.value = key
}

function dragLeave(event: DragEvent, key: string): void {
  if (
    event.currentTarget instanceof HTMLElement &&
    event.relatedTarget instanceof Node &&
    event.currentTarget.contains(event.relatedTarget)
  )
    return

  if (dropKey.value === key) dropKey.value = null
}

function drop(event: DragEvent, address: CellAddress): void {
  if (!canDrop(address)) return

  event.preventDefault()
  dropKey.value = null
  emit('drop', address)
}
</script>

<template>
  <div ref="grid" class="calendar-scroll">
    <table
      class="shift-grid"
      :class="'shift-grid-' + mode"
      :style="{ '--calendar-days': days.length }"
      role="grid"
      aria-multiselectable="true"
      :aria-label="text.schedule"
    >
      <colgroup>
        <col class="employee-column" />
        <col v-for="day in days" :key="day.key" class="day-column" />
      </colgroup>
      <thead>
        <tr>
          <th class="sticky-employee" scope="col">{{ text.employee }}</th>
          <th v-for="day in days" :key="day.key" scope="col">
            <button
              class="calendar-day"
              type="button"
              :data-date="day.key"
              :disabled="locked || moving"
              :aria-label="day.full"
              :title="day.full"
              aria-haspopup="dialog"
              @click="dateMenu($event, day.key)"
            >
              <span>{{ day.weekday }}</span><span>{{ day.day }}</span>
            </button>
          </th>
        </tr>
      </thead>

      <tbody>
        <tr v-for="(row, rowIndex) in rows" :key="row.employee.id">
          <th class="sticky-employee" scope="row">
            <CalendarEmployee :employee="row.employee" :text="text" />
          </th>
          <ShiftCalendarCells
            :cells="row.cells"
            :text="text"
            :mode="mode"
            :selected="selected"
            :tab-key="tabKey"
            :drop-key="dropKey"
            :locked="locked"
            :moving="moving"
            @select="clickCell"
            @options="menu"
            @navigate="(event, dayIndex, cell) => keydown(event, rowIndex, dayIndex, cell)"
            @focus-cell="focusKey = $event"
            @drag-shift="startDrag"
            @drag-over="dragOver"
            @drag-leave="dragLeave"
            @drag-end="$emit('dragEnd')"
            @drop="drop"
          />
        </tr>
      </tbody>

      <tfoot>
        <tr>
          <th class="sticky-employee" scope="row">{{ text.coverage }}</th>
          <td
            v-for="day in days"
            :key="day.key"
            :data-date="day.key"
            :class="{ covered: (coverage.get(day.key) ?? 0) > 0 }"
            :aria-label="text.coverageFor(day.full, coverage.get(day.key) ?? 0)"
          >
            {{ coverage.get(day.key) ?? 0 }}
          </td>
        </tr>
      </tfoot>
    </table>
  </div>
</template>
