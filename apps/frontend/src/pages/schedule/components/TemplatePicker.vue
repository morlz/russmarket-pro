<script setup lang="ts">
import { onMounted, onUnmounted, ref, useTemplateRef } from 'vue'
import { formatShiftTime, shiftDuration } from '../domain/calendar'
import type { ShiftTemplate, ShiftValue } from '../domain/draft'
import type { CalendarMessages } from '../locales/en'
import { formatDuration } from '../locales/useScheduleLocale'
import type { PickerAnchor } from '../useShiftEditor'
import CalendarIcon from './CalendarIcon.vue'

const props = defineProps<{
  text: CalendarMessages
  anchor: PickerAnchor
  label: string
  templates: readonly ShiftTemplate[]
  employeeCount: number
  shift: ShiftValue | null
  error: string | null
}>()

defineEmits<{
  select: [template: ShiftTemplate]
  edit: []
  move: []
  clear: []
  close: []
}>()

const popup = useTemplateRef<HTMLElement>('popup')
const position = ref({ left: '8px', top: '8px' })
let resizeObserver: ResizeObserver | undefined

function place(): void {
  if (!popup.value) return

  const anchor = props.anchor.getBoundingClientRect()
  const { width, height } = popup.value.getBoundingClientRect()
  const left = Math.max(8, Math.min(anchor.left, globalThis.innerWidth - width - 8))
  const bottomEdge = globalThis.innerHeight - height - 8
  const below = anchor.bottom + 4
  const top = Math.max(8, Math.min(below <= bottomEdge ? below : anchor.top - height - 4, bottomEdge))

  position.value = { left: `${left}px`, top: `${top}px` }
}

function keepFocus(event: KeyboardEvent): void {
  const buttons = popup.value?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
  if (!buttons?.length) return

  const first = buttons.item(0)
  const last = buttons.item(buttons.length - 1)
  const active = globalThis.document.activeElement

  if (event.shiftKey && active === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && active === last) {
    event.preventDefault()
    first.focus()
  }
}

onMounted(() => {
  const element = popup.value
  if (!element) return

  resizeObserver = new ResizeObserver(place)
  resizeObserver.observe(element)
  globalThis.addEventListener('resize', place)
  globalThis.addEventListener('scroll', place, { capture: true, passive: true })
  place()
  element.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
})

onUnmounted(() => {
  resizeObserver?.disconnect()
  globalThis.removeEventListener('resize', place)
  globalThis.removeEventListener('scroll', place, true)
})
</script>

<template>
  <Teleport to="body">
    <div class="template-picker-layer" @click.self="$emit('close')">
      <section
        ref="popup"
        class="template-picker"
        role="dialog"
        aria-modal="true"
        :aria-label="label"
        :style="position"
        @keydown.esc.prevent.stop="$emit('close')"
        @keydown.tab="keepFocus"
      >
        <div class="template-picker-header">
          <div>
            <h2>{{ label }}</h2>
            <p>{{ text.employees(employeeCount) }}</p>
            <p v-if="shift">
              {{ formatShiftTime(shift.startMinute, shift.endMinute) }} ·
              {{ formatDuration(shiftDuration(shift.startMinute, shift.endMinute), text) }}
            </p>
          </div>
          <button class="schedule-icon-button" type="button" :aria-label="text.closePicker" @click="$emit('close')">
            <CalendarIcon name="close" />
          </button>
        </div>

        <button
          v-for="template in templates"
          :key="template.id"
          class="template-picker-option"
          type="button"
          :data-template="template.kind.toLowerCase()"
          :disabled="!employeeCount"
          @click="$emit('select', template)"
        >
          <span>{{ text.templateNames[template.kind] }}</span>
          <span>{{ formatShiftTime(template.startMinute, template.endMinute) }}</span>
        </button>

        <p v-if="error" class="custom-error" role="alert">{{ error }}</p>

        <template v-if="shift">
          <button class="template-picker-action" type="button" @click="$emit('edit')">{{ text.editTime }}</button>
          <button class="template-picker-action" type="button" @click="$emit('move')">{{ text.move }}</button>
          <button class="template-picker-action" type="button" @click="$emit('clear')">{{ text.clear }}</button>
        </template>
      </section>
    </div>
  </Teleport>
</template>
