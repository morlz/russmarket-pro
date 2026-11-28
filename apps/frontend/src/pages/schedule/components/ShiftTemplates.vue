<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { formatShiftTime, shiftDuration } from '../domain/calendar'
import type { ShiftTemplate } from '../domain/draft'
import type { CalendarMessages } from '../locales/en'
import { formatDuration } from '../locales/useScheduleLocale'
import CalendarIcon from './CalendarIcon.vue'

const props = defineProps<{
  text: CalendarMessages
  templates: readonly ShiftTemplate[]
  selectionSize: number
  invalid: boolean
  locked: boolean
}>()

const emit = defineEmits<{
  applyTemplate: [template: ShiftTemplate]
  applyCustom: []
  dragTemplate: [template: ShiftTemplate]
  dragEnd: []
}>()

const start = defineModel<string>('start', { required: true })
const end = defineModel<string>('end', { required: true })
const startField = useTemplateRef<HTMLInputElement>('startField')

defineExpose({
  focusStart(): void {
    startField.value?.focus()
  }
})

function startDrag(event: DragEvent, template: ShiftTemplate): void {
  if (props.locked || !event.dataTransfer) {
    event.preventDefault()
    return
  }

  event.dataTransfer.effectAllowed = 'copy'
  event.dataTransfer.setData('text/plain', template.id)
  emit('dragTemplate', template)
}
</script>

<template>
  <aside class="shift-template-panel" aria-labelledby="shift-templates-title">
    <h2 id="shift-templates-title">{{ text.templates }}</h2>

    <div class="template-cards">
      <button
        v-for="(template, index) in templates"
        :key="template.id"
        class="template-option"
        type="button"
        :data-template="template.kind.toLowerCase()"
        :draggable="!locked"
        :aria-disabled="!selectionSize || locked"
        :aria-keyshortcuts="String(index + 1)"
        @click="$emit('applyTemplate', template)"
        @dragstart="startDrag($event, template)"
        @dragend="$emit('dragEnd')"
      >
        <span class="template-name">{{ text.templateNames[template.kind] }}</span>
        <span class="template-hours">
          {{ formatShiftTime(template.startMinute, template.endMinute) }} ·
          {{ formatDuration(shiftDuration(template.startMinute, template.endMinute), text) }}
        </span>
        <span class="template-shortcut" aria-hidden="true">{{ index + 1 }}</span>
      </button>
    </div>

    <form class="custom-shift" novalidate @submit.prevent="$emit('applyCustom')">
      <h2>{{ text.custom }}</h2>

      <div class="custom-shift-times">
        <label>
          <span>{{ text.starts }}</span>
          <input
            ref="startField"
            v-model="start"
            type="time"
            step="60"
            :disabled="locked"
            :aria-invalid="invalid"
            :aria-describedby="invalid ? 'custom-shift-error' : undefined"
          />
        </label>
        <label>
          <span>{{ text.ends }}</span>
          <input
            v-model="end"
            type="time"
            step="60"
            :disabled="locked"
            :aria-invalid="invalid"
            :aria-describedby="invalid ? 'custom-shift-error' : undefined"
          />
        </label>
      </div>

      <p v-if="invalid" id="custom-shift-error" class="custom-error" role="alert">{{ text.invalidTime }}</p>
      <button class="button button-subtle assign-custom" type="submit" :disabled="!selectionSize || locked">
        <CalendarIcon name="plus" />
        {{ text.apply }}
      </button>
    </form>
  </aside>
</template>
