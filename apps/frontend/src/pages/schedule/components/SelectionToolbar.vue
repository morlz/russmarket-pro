<script setup lang="ts">
import type { CalendarMessages } from '../locales/en'
import CalendarIcon from './CalendarIcon.vue'

defineProps<{
  text: CalendarMessages
  cells: number
  employees: number
  days: number
  locked: boolean
  moving: boolean
}>()

function requestTemplate(event: MouseEvent): void {
  if (event.currentTarget instanceof HTMLElement) emit('template', event.currentTarget)
}

const emit = defineEmits<{
  template: [anchor: HTMLElement]
  clear: []
  deselect: []
}>()
</script>

<template>
  <div class="selection-toolbar">
    <div class="selection-counts" role="status">
      <span>{{ text.selected }}:</span>
      <strong>{{ text.cells(cells) }}</strong>
      <span>{{ text.employees(employees) }} · {{ text.days(days) }}</span>
    </div>
    <div class="selection-actions">
      <button type="button" :disabled="locked" @click="requestTemplate">
        <CalendarIcon name="grid" />
        <span>{{ text.applyTemplate }}</span>
      </button>
      <button type="button" :disabled="locked" @click="$emit('clear')">
        <CalendarIcon name="clear" />
        <span>{{ text.clear }}</span>
      </button>
      <button type="button" :disabled="moving" @click="$emit('deselect')">
        <CalendarIcon name="close" />
        <span>{{ text.deselect }}</span>
      </button>
    </div>
  </div>
</template>
