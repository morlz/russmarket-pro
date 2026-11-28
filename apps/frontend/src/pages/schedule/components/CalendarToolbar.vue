<script setup lang="ts">
import { useTemplateRef } from 'vue'
import type { CalendarMode } from '../domain/calendar'
import type { CalendarMessages } from '../locales/en'
import CalendarIcon from './CalendarIcon.vue'

defineProps<{
  text: CalendarMessages
  mode: CalendarMode
  period: string
  locked: boolean
  canGoPrevious: boolean
  canGoNext: boolean
}>()

defineEmits<{
  mode: [value: CalendarMode]
  previous: []
  next: []
  today: []
}>()

const search = defineModel<string>('search', { required: true })
const searchField = useTemplateRef<HTMLInputElement>('searchField')

function clearSearch(): void {
  search.value = ''
  searchField.value?.focus()
}
</script>

<template>
  <div class="schedule-toolbar">
    <div class="schedule-search">
      <CalendarIcon name="search" />
      <input ref="searchField" v-model="search" type="search" :placeholder="text.search" :aria-label="text.search" />
      <button v-if="search" type="button" :aria-label="text.clearSearch" @click="clearSearch">
        <CalendarIcon name="close" />
      </button>
    </div>

    <div class="schedule-period-mode" role="group" :aria-label="text.schedule">
      <button type="button" :aria-pressed="mode === 'month'" :disabled="locked" @click="$emit('mode', 'month')">
        {{ text.month }}
      </button>
      <button type="button" :aria-pressed="mode === 'week'" :disabled="locked" @click="$emit('mode', 'week')">
        {{ text.week }}
      </button>
    </div>

    <div class="schedule-period-nav">
      <button
        class="schedule-icon-button"
        type="button"
        :aria-label="text.previous"
        :title="text.previous"
        :disabled="locked || !canGoPrevious"
        @click="$emit('previous')"
      >
        <CalendarIcon name="previous" />
      </button>
      <button
        class="period-caption"
        type="button"
        :title="text.today"
        :aria-label="period + ', ' + text.today"
        :disabled="locked"
        @click="$emit('today')"
      >
        {{ period }}
      </button>
      <button
        class="schedule-icon-button"
        type="button"
        :aria-label="text.next"
        :title="text.next"
        :disabled="locked || !canGoNext"
        @click="$emit('next')"
      >
        <CalendarIcon name="next" />
      </button>
    </div>
  </div>
</template>
