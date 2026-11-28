<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { RouterLink } from 'vue-router'
import CalendarIcon from './components/CalendarIcon.vue'
import CalendarSidebar from './components/CalendarSidebar.vue'
import CalendarToolbar from './components/CalendarToolbar.vue'
import SelectionToolbar from './components/SelectionToolbar.vue'
import ShiftCalendarGrid from './components/ShiftCalendarGrid.vue'
import ShiftTemplates from './components/ShiftTemplates.vue'
import TemplatePicker from './components/TemplatePicker.vue'
import { formatCalendarDays, formatDayLabel, formatPeriod } from './domain/calendar'
import { coverageByDay } from './domain/draft'
import { scheduleTransport } from './graphql/schedule-transport'
import { useScheduleLocale } from './locales/useScheduleLocale'
import { useDraftNavigationGuard } from './useDraftNavigationGuard'
import { useScheduleDraft } from './useScheduleDraft'
import { useSchedulePeriod } from './useSchedulePeriod'
import { useShiftEditor } from './useShiftEditor'

const search = ref('')
const collapsed = ref(false)
const templatePanel = useTemplateRef<InstanceType<typeof ShiftTemplates>>('templatePanel')
const calendarGrid = useTemplateRef<InstanceType<typeof ShiftCalendarGrid>>('calendarGrid')
const { text, locale, setLocale } = useScheduleLocale()

const { anchor, mode, range, canGoPrevious, canGoNext, showPeriod, step, goToday } = useSchedulePeriod(() => {
  calendarGrid.value?.revealDate()
})
const days = computed(() => range.value.days)
const dayLabels = computed(() => formatCalendarDays(days.value, locale.value))
const period = computed(() => formatPeriod(range.value, mode.value, locale.value))

const {
  snapshot,
  assignments,
  dirty,
  loading,
  loadFailed,
  writing,
  busy,
  conflicted,
  feedback,
  canSave,
  canPublish,
  canFillSample,
  version,
  load,
  update,
  fillSample,
  save,
  publish
} = useScheduleDraft(range, scheduleTransport)

useDraftNavigationGuard(
  () => dirty.value,
  () => writing.value !== null,
  () => text.value.discardChanges
)

const employees = computed(() => snapshot.value?.employees ?? [])
const templates = computed(() => snapshot.value?.templates ?? [])
const matchingEmployees = computed(() => {
  const filter = search.value.trim().normalize().toLowerCase()

  return filter
    ? employees.value.filter(({ fullName }) => fullName.normalize().toLowerCase().includes(filter))
    : employees.value
})

const employeeIds = computed(() => matchingEmployees.value.map(({ id }) => id))
const coverage = computed(() =>
  coverageByDay(
    assignments.value,
    days.value,
    employees.value.map(({ id }) => id)
  )
)
const locked = computed(() => busy.value || loadFailed.value || conflicted.value)
const editor = useShiftEditor(employeeIds, days, assignments, locked, update, (cell) => {
  void calendarGrid.value?.focusCell(cell)
})
const {
  selected,
  employeeCount,
  dayCount,
  start,
  end,
  invalidTime,
  picker,
  pickerEmployeeCount,
  moveSource,
  editingLocked,
  dragKind
} = editor

const pickerTitle = computed(() =>
  picker.value?.day ? formatDayLabel(picker.value.day, locale.value) : text.value.applyTemplate
)
const limitError = computed(() => (feedback.value === 'tooManyChanges' ? text.value.tooManyChanges : null))
const message = computed(() => {
  if (conflicted.value) return text.value.conflict
  if (limitError.value) return limitError.value
  if (moveSource.value) return text.value.moving
  return feedback.value ? text.value[feedback.value] : ''
})

async function editPickedTime(): Promise<void> {
  if (!editor.editPicked()) return

  await nextTick()
  templatePanel.value?.focusStart()
}

function shortcuts(event: KeyboardEvent): void {
  if (event.key === 'Escape' && moveSource.value) {
    event.preventDefault()
    editor.cancelMove()
    return
  }

  const target = event.target
  if (
    event.defaultPrevented ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.repeat ||
    !(target instanceof HTMLElement) ||
    !target.closest('.schedule-workspace') ||
    target.matches('input, textarea, select') ||
    target.isContentEditable
  )
    return

  if (event.key === 'Escape' && selected.value.size) {
    event.preventDefault()
    editor.deselect()
    return
  }

  if (editingLocked.value) return

  if (
    (event.key === 'Backspace' || event.key === 'Delete') &&
    selected.value.size &&
    target instanceof HTMLButtonElement &&
    target.dataset['cellKey']
  ) {
    event.preventDefault()
    editor.clearSelection()
    return
  }

  const template = /^[1-3]$/.test(event.key) ? templates.value[Number(event.key) - 1] : undefined

  if (template && selected.value.size) {
    event.preventDefault()
    editor.applyTemplate(template)
  }
}

async function retryLoad(): Promise<void> {
  await load(conflicted.value)
}

async function reconcile(): Promise<void> {
  await load(true)
}
</script>

<template>
  <div class="schedule-shell" :class="{ 'sidebar-is-collapsed': collapsed }" @keydown="shortcuts">
    <CalendarSidebar
      :text="text"
      :locale="locale"
      :collapsed="collapsed"
      @locale="setLocale"
      @toggle="collapsed = !collapsed"
    />

    <main class="schedule-main">
      <div class="schedule-breadcrumb">
        <RouterLink class="schedule-back" :to="{ name: 'workspace-status' }" :aria-label="text.schedules">
          <CalendarIcon name="previous" />
        </RouterLink>
        <span>{{ text.schedules }}</span>
      </div>

      <header class="schedule-heading">
        <h1>{{ text.schedule }}</h1>
        <div class="schedule-header-actions">
          <span v-if="version?.publishedAt && !dirty" class="publication-label">{{ text.published }}</span>
          <button
            class="button button-subtle"
            type="button"
            :disabled="!canPublish || moveSource !== null"
            @click="publish"
          >
            {{ writing === 'publish' ? text.publishing : text.publish }}
          </button>
          <button class="button button-primary" type="button" :disabled="!canSave || moveSource !== null" @click="save">
            {{ writing === 'save' ? text.saving : text.save }}
          </button>
        </div>
      </header>

      <div class="schedule-workspace">
        <section class="calendar-card" :aria-label="text.schedule" :aria-busy="loading">
          <SelectionToolbar
            v-if="selected.size"
            :text="text"
            :cells="selected.size"
            :employees="employeeCount"
            :days="dayCount"
            :locked="editingLocked"
            :moving="moveSource !== null"
            @template="editor.openSelection"
            @clear="editor.clearSelection"
            @deselect="editor.deselect"
          />
          <CalendarToolbar
            v-else
            v-model:search="search"
            :text="text"
            :mode="mode"
            :period="period"
            :locked="writing !== null"
            :can-go-previous="canGoPrevious"
            :can-go-next="canGoNext"
            @mode="showPeriod(anchor, $event)"
            @previous="step(-1)"
            @next="step(1)"
            @today="goToday"
          />

          <div v-if="loading && !snapshot" class="calendar-empty" role="status">{{ text.loading }}</div>
          <div v-else-if="loadFailed" class="calendar-empty" :class="{ 'calendar-retry-row': snapshot }" role="alert">
            <span>{{ text.loadFailed }}</span>
            <button class="button button-subtle" type="button" @click="retryLoad">{{ text.retry }}</button>
          </div>
          <div v-if="snapshot && !employees.length" class="calendar-empty" role="status">{{ text.noEmployees }}</div>
          <template v-else-if="snapshot">
            <p v-if="!matchingEmployees.length" class="calendar-no-results" role="status">{{ text.noMatches }}</p>
            <ShiftCalendarGrid
              ref="calendarGrid"
              :text="text"
              :employees="matchingEmployees"
              :days="dayLabels"
              :mode="mode"
              :anchor-date="anchor"
              :assignments="assignments"
              :selected="selected"
              :coverage="coverage"
              :templates="templates"
              :locked="locked"
              :drag-kind="dragKind"
              :moving="moveSource !== null"
              @select="editor.select"
              @extend="editor.extend"
              @menu="editor.openCell"
              @day-menu="editor.openDay"
              @drag-shift="editor.dragShift"
              @drag-end="editor.stopDrag"
              @drop="editor.drop"
              @move="editor.finishMove"
            />
          </template>
        </section>

        <ShiftTemplates
          ref="templatePanel"
          v-model:start="start"
          v-model:end="end"
          :text="text"
          :templates="templates"
          :selection-size="selected.size"
          :invalid="invalidTime"
          :locked="editingLocked"
          @apply-template="editor.applyTemplate"
          @apply-custom="editor.applyCustom"
          @drag-template="editor.dragTemplate"
          @drag-end="editor.stopDrag"
        />
      </div>

      <div class="schedule-feedback" :class="{ 'has-feedback': message }">
        <span role="status">{{ message }}</span>
        <button v-if="conflicted" class="button button-subtle" type="button" :disabled="busy" @click="reconcile">
          {{ text.refresh }}
        </button>
        <button v-if="moveSource" class="button button-subtle" type="button" @click="editor.cancelMove">
          {{ text.cancelMove }}
        </button>
      </div>

      <footer class="schedule-footer">
        <button
          class="button button-subtle"
          type="button"
          :disabled="!canFillSample || moveSource !== null"
          @click="fillSample"
        >
          {{ text.fillSample }}
        </button>
        <a href="https://github.com/morlz/russmarket-pro" target="_blank" rel="noopener noreferrer">
          {{ text.githubRepository }}
        </a>
      </footer>
    </main>

    <TemplatePicker
      v-if="picker"
      :text="text"
      :label="pickerTitle"
      :anchor="picker.anchor"
      :templates="templates"
      :employee-count="pickerEmployeeCount"
      :shift="picker.shift"
      :error="limitError"
      @select="editor.applyPickedTemplate"
      @edit="editPickedTime"
      @move="editor.beginMove"
      @clear="editor.clearPickerShift"
      @close="editor.closePicker()"
    />
  </div>
</template>

<style src="./styles/schedule-shell.css"></style>
<style src="./styles/calendar-sidebar.css"></style>
<style src="./styles/calendar-controls.css"></style>
<style src="./styles/schedule-grid.css"></style>
<style src="./styles/schedule-cells.css"></style>
<style src="./styles/shift-templates.css"></style>
