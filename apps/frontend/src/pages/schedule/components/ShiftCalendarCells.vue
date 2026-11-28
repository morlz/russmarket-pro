<script setup lang="ts">
import type { CalendarMode } from '../domain/calendar'
import type { CellAddress } from '../domain/draft'
import type { CalendarMessages } from '../locales/en'
import CalendarIcon from './CalendarIcon.vue'
import type { CalendarGridCell } from './calendar-grid-cell'

defineProps<{
  cells: readonly CalendarGridCell[]
  text: CalendarMessages
  mode: CalendarMode
  selected: ReadonlyMap<string, CellAddress>
  tabKey: string | null | undefined
  dropKey: string | null
  locked: boolean
  moving: boolean
}>()

defineEmits<{
  select: [event: MouseEvent, cell: CellAddress]
  options: [event: Event, cell: CellAddress]
  navigate: [event: KeyboardEvent, index: number, cell: CellAddress]
  focusCell: [key: string]
  dragShift: [event: DragEvent, cell: CellAddress]
  dragOver: [event: DragEvent, cell: CellAddress]
  dragLeave: [event: DragEvent, key: string]
  dragEnd: []
  drop: [event: DragEvent, cell: CellAddress]
}>()
</script>

<template>
  <td
    v-for="(cell, index) in cells"
    :key="cell.key"
    v-memo="[
      cell,
      index,
      text,
      mode,
      locked,
      moving,
      selected.has(cell.key),
      tabKey === cell.key,
      dropKey === cell.key
    ]"
    class="calendar-cell"
    :aria-selected="selected.has(cell.key)"
    :class="{ 'is-drop-target': dropKey === cell.key }"
    @dragenter="$emit('dragOver', $event, cell.address)"
    @dragover="$emit('dragOver', $event, cell.address)"
    @dragleave="$emit('dragLeave', $event, cell.key)"
    @drop="$emit('drop', $event, cell.address)"
  >
    <button
      class="shift-cell-button"
      type="button"
      :data-cell-key="cell.key"
      :data-employee-id="cell.address.employeeId"
      :data-date="cell.address.date"
      :data-template="cell.assigned ? cell.tone : undefined"
      :aria-label="cell.label"
      :title="cell.label"
      :aria-disabled="locked"
      :tabindex="tabKey === cell.key ? 0 : -1"
      :draggable="cell.assigned && !locked && !moving"
      @focus="$emit('focusCell', cell.key)"
      @click="$emit('select', $event, cell.address)"
      @contextmenu.prevent="$emit('options', $event, cell.address)"
      @dblclick.prevent="$emit('options', $event, cell.address)"
      @keydown="$emit('navigate', $event, index, cell.address)"
      @dragstart="$emit('dragShift', $event, cell.address)"
      @dragend="$emit('dragEnd')"
    >
      <span v-if="cell.assigned" class="shift-chip">
        <span v-if="mode === 'week'" class="shift-time" :class="{ 'shift-time-minutes': cell.time.includes(':') }">
          {{ cell.time }}
        </span>
        <span class="shift-duration">{{ cell.duration }}</span>
      </span>
      <span v-else class="empty-shift" aria-hidden="true" />
    </button>

    <button
      v-if="selected.has(cell.key) && !moving"
      type="button"
      tabindex="-1"
      class="cell-options"
      :class="{ 'assigned-options': cell.assigned }"
      :aria-label="text.assignShift + ', ' + cell.label"
      :title="text.assignShift"
      :disabled="locked"
      aria-haspopup="dialog"
      @click.stop="$emit('options', $event, cell.address)"
    >
      <CalendarIcon :name="cell.assigned ? 'grid' : 'plus'" />
    </button>
  </td>
</template>
