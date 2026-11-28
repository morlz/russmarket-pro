import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue'
import type { ComputedRef } from 'vue'
import { sameCalendarRange } from './domain/calendar.ts'
import type { CalendarRange } from './domain/calendar'
import {
  applyDraft,
  cellKey,
  displayedAssignments,
  reconcileDraft,
  sampleShiftChanges,
  savedAssignments
} from './domain/draft.ts'
import type { CellChange, Draft, Schedule } from './domain/draft'
import type { SavedRevision, ScheduleTransport } from './graphql/schedule-transport'

type WriteAction = 'save' | 'publish'
type Feedback =
  | 'saveFailed'
  | 'publishFailed'
  | 'savedMessage'
  | 'publishedMessage'
  | 'tooManyChanges'
  | 'sampleFilled'
  | 'sampleFull'

interface LoadedSchedule {
  range: CalendarRange
  schedule: Schedule
}

interface RevisionNotice {
  revision: number
}

export function useScheduleDraft(range: ComputedRef<CalendarRange>, transport: ScheduleTransport) {
  const loaded = shallowRef<LoadedSchedule | null>(null)
  const version = shallowRef<SavedRevision | null>(null)
  const draft = shallowRef<Draft>(new Map())
  const reading = ref(false)
  const loadFailed = ref(false)
  const writing = ref<WriteAction | null>(null)
  const conflicted = ref(false)
  const feedback = ref<Feedback | null>(null)
  const latestNotice = shallowRef<RevisionNotice | null>(null)
  let readController: AbortController | null = null
  let attemptedNotice: RevisionNotice | null = null

  const snapshot = computed(() => {
    const current = loaded.value
    return current && sameCalendarRange(current.range, range.value) ? current.schedule : null
  })

  const dirty = computed(() => draft.value.size > 0)
  const baseline = computed(() => savedAssignments(snapshot.value?.shifts ?? []))
  const assignments = computed(() => displayedAssignments(baseline.value, draft.value, range.value.days))
  const loading = computed(() => reading.value || (writing.value !== null && snapshot.value === null))
  const busy = computed(() => loading.value || writing.value !== null)
  const canWrite = computed(() => snapshot.value !== null && !busy.value && !conflicted.value && !loadFailed.value)
  const canSave = computed(() => canWrite.value && (dirty.value || version.value?.revision === 0))
  const canFillSample = computed(
    () => canWrite.value && Boolean(snapshot.value?.employees.length && snapshot.value.templates.length)
  )
  const canPublish = computed(
    () =>
      canWrite.value &&
      !dirty.value &&
      version.value !== null &&
      version.value.revision > 0 &&
      version.value.publishedAt === null
  )

  async function load(reconcile = false): Promise<void> {
    if (writing.value) return

    readController?.abort()
    const controller = new AbortController()
    const interval = range.value
    readController = controller
    reading.value = true
    loadFailed.value = false

    try {
      const schedule = await transport.read(interval, controller.signal)
      if (readController !== controller || !sameCalendarRange(interval, range.value)) return
      if (!schedule) {
        loadFailed.value = true
        return
      }

      loaded.value = { range: interval, schedule }
      const previousRevision = version.value?.revision
      if (
        dirty.value &&
        (schedule.revision < (latestNotice.value?.revision ?? 0) ||
          (!reconcile && previousRevision !== undefined && previousRevision !== schedule.revision))
      ) {
        conflicted.value = true
        return
      }

      version.value = { revision: schedule.revision, publishedAt: schedule.publishedAt ?? null }
      if (dirty.value) draft.value = reconcileDraft(draft.value, baseline.value, interval.days)
      conflicted.value = false

      const confirmedPublish = feedback.value === 'publishFailed' && version.value.publishedAt !== null
      const confirmedEmptySave = feedback.value === 'saveFailed' && previousRevision === 0 && !dirty.value
      const advanced = previousRevision !== undefined && schedule.revision > previousRevision
      if (reconcile || (advanced && (confirmedPublish || confirmedEmptySave))) feedback.value = null
    } catch {
      if (readController === controller && sameCalendarRange(interval, range.value)) loadFailed.value = true
    } finally {
      if (readController === controller) {
        readController = null
        reading.value = false
      }
    }
  }

  watch(
    [() => range.value.from, () => range.value.to, writing],
    ([from, to, action], [previousFrom, previousTo]) => {
      if (!action && (!snapshot.value || from !== previousFrom || to !== previousTo)) void load()
    },
    { immediate: true }
  )

  watch([latestNotice, version, reading, writing, dirty], ([notice, known, isReading, activeWrite, hasDraft]) => {
    if (isReading || activeWrite || !notice || notice.revision <= (known?.revision ?? -1)) return
    if (hasDraft) {
      conflicted.value = true
      return
    }
    if (!snapshot.value && !loadFailed.value) return
    if (notice === attemptedNotice || (notice.revision === attemptedNotice?.revision && !loadFailed.value)) return

    attemptedNotice = notice
    void load()
  })

  const unsubscribe = transport.subscribe((revision) => {
    // A reconnect can replay the same revision and recover a failed read.
    if (revision >= (latestNotice.value?.revision ?? 0)) latestNotice.value = { revision }
  })
  onScopeDispose(() => {
    unsubscribe()
    readController?.abort()
    readController = null
  })

  function update(changes: readonly CellChange[]): boolean {
    if (!canWrite.value || !changes.length) return false
    const next = applyDraft(draft.value, baseline.value, changes)
    if (!next) {
      feedback.value = 'tooManyChanges'
      return false
    }

    draft.value = next
    feedback.value = null
    return true
  }

  function fillSample(): void {
    const current = snapshot.value
    if (!current || !canFillSample.value) return

    const changes = sampleShiftChanges(
      range.value.days,
      current.employees.map(({ id }) => id),
      current.templates,
      assignments.value,
      draft.value
    )
    if (!changes.length) feedback.value = 'sampleFull'
    else if (update(changes)) feedback.value = 'sampleFilled'
  }

  function acknowledge(revision: SavedRevision): void {
    const current = loaded.value
    if (current) {
      const dates = new Set(current.range.days)
      const shifts = new Map(current.schedule.shifts.map((shift) => [cellKey(shift), shift]))
      for (const { address, shift } of draft.value.values()) {
        if (!dates.has(address.date)) continue
        if (shift) shifts.set(cellKey(address), { ...address, ...shift })
        else shifts.delete(cellKey(address))
      }
      loaded.value = {
        range: current.range,
        schedule: { ...current.schedule, ...revision, shifts: [...shifts.values()] }
      }
    }

    version.value = revision
    draft.value = new Map()
    conflicted.value = false
  }

  async function write(action: WriteAction): Promise<void> {
    if (!version.value || !(action === 'save' ? canSave.value : canPublish.value)) return

    const expectedRevision = version.value.revision
    const failed = action === 'save' ? 'saveFailed' : 'publishFailed'
    writing.value = action
    feedback.value = null

    try {
      const result =
        action === 'save'
          ? await transport.save(expectedRevision, [...draft.value.values()])
          : await transport.publish(expectedRevision)

      if (result === 'conflict') {
        conflicted.value = true
      } else if (!result) {
        feedback.value = failed
      } else {
        acknowledge(result)
        feedback.value = action === 'save' ? 'savedMessage' : 'publishedMessage'
      }
    } catch {
      feedback.value = failed
    } finally {
      writing.value = null
    }
  }

  return {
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
    save: () => write('save'),
    publish: () => write('publish')
  }
}
