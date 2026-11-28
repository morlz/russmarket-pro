<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { onBeforeRouteLeave, RouterLink, useRoute, useRouter } from 'vue-router'
import CalendarIcon from './components/CalendarIcon.vue'
import CalendarSidebar from './components/CalendarSidebar.vue'
import CalendarToolbar from './components/CalendarToolbar.vue'
import SelectionToolbar from './components/SelectionToolbar.vue'
import ShiftCalendarGrid from './components/ShiftCalendarGrid.vue'
import ShiftTemplates from './components/ShiftTemplates.vue'
import TemplatePicker from './components/TemplatePicker.vue'
import {
  calendarRange,
  formatCalendarDays,
  formatDayLabel,
  formatPeriod,
  isCalendarDate,
  movePeriod,
  today
} from './domain/calendar'
import type { CalendarMode } from './domain/calendar'
import { coverageByDay } from './domain/draft'
import { useScheduleLocale } from './locales/useScheduleLocale'
import { useScheduleDraft } from './useScheduleDraft'
import { useShiftEditor } from './useShiftEditor'

const route = useRoute()
const router = useRouter()
const anchor = computed(() => {
  const date = route.query['date']
  return isCalendarDate(date) ? date : today()
})
const mode = computed<CalendarMode>(() => (route.query['view'] === 'month' ? 'month' : 'week'))
const search = ref('')
const collapsed = ref(false)
const templatePanel = useTemplateRef<InstanceType<typeof ShiftTemplates>>('templatePanel')
const calendarGrid = useTemplateRef<InstanceType<typeof ShiftCalendarGrid>>('calendarGrid')
const { text, locale, setLocale } = useScheduleLocale()

const range = computed(() => calendarRange(anchor.value, mode.value))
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
} = useScheduleDraft(range)

const employees = computed(() => snapshot.value?.employees ?? [])
const templates = computed(() => snapshot.value?.templates ?? [])
const matchingEmployees = computed(() => {
  const filter = search.value.trim().toLocaleLowerCase(locale.value)

  return filter
    ? employees.value.filter((employee) => employee.fullName.toLocaleLowerCase(locale.value).includes(filter))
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
const locked = computed(() => busy.value || loadFailed.value)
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
  dragKind
} = editor

const pickerTitle = computed(() =>
  picker.value?.day ? formatDayLabel(picker.value.day, locale.value) : text.value.applyTemplate
)
const limitError = computed(() => (feedback.value === 'tooManyChanges' ? text.value.tooManyChanges : null))
const message = computed(() => {
  if (limitError.value) return limitError.value
  if (conflicted.value) return text.value.conflict
  if (moveSource.value) return text.value.moving
  return feedback.value ? text.value[feedback.value] : ''
})

onBeforeRouteLeave(() => !dirty.value || globalThis.confirm(text.value.discardChanges))

function showPeriod(date: string, view: CalendarMode): void {
  void router.replace({ query: { ...route.query, date, view } })
}

function step(direction: -1 | 1): void {
  showPeriod(movePeriod(anchor.value, mode.value, direction), mode.value)
}

function goToday(): void {
  const currentDate = today()
  if (anchor.value === currentDate) calendarGrid.value?.revealDate()
  else showPeriod(currentDate, mode.value)
}

async function editPickedTime(): Promise<void> {
  if (!editor.editPicked()) return

  await nextTick()
  templatePanel.value?.focusStart()
}

function shortcuts(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    if (moveSource.value) editor.cancelMove()
    else if (selected.value.size) editor.deselect()
    return
  }

  const target = event.target
  if (
    event.defaultPrevented ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.repeat ||
    locked.value ||
    (target instanceof HTMLElement && (target.matches('input, textarea, select') || target.isContentEditable))
  )
    return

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
  await load()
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
          <button class="button button-subtle" type="button" :disabled="!canPublish" @click="publish">
            {{ writing === 'publish' ? text.publishing : text.publish }}
          </button>
          <button class="button button-primary" type="button" :disabled="!canSave" @click="save">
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
            :locked="locked"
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
            @mode="showPeriod(anchor, $event)"
            @previous="step(-1)"
            @next="step(1)"
            @today="goToday"
          />

          <div v-if="loading && !snapshot" class="calendar-empty" role="status">{{ text.loading }}</div>
          <div v-else-if="loadFailed" class="calendar-empty" role="alert">
            <span>{{ text.loadFailed }}</span>
            <button class="button button-subtle" type="button" @click="retryLoad">{{ text.retry }}</button>
          </div>
          <div v-else-if="!employees.length" class="calendar-empty" role="status">{{ text.noEmployees }}</div>
          <template v-else>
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
          :locked="locked"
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
        <button v-else-if="moveSource" class="button button-subtle" type="button" @click="editor.cancelMove">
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
