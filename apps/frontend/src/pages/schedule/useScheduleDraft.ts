import { CombinedGraphQLErrors } from '@apollo/client'
import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue'
import type { ComputedRef } from 'vue'
import {
  PublishScheduleDocument,
  ReadScheduleDocument,
  SaveScheduleDocument
} from '../../graphql/__generated__/graphql'
import type { ShiftChangeInput } from '../../graphql/__generated__/graphql'
import { apolloClient } from '../../graphql/client'
import type { CalendarRange } from './domain/calendar'
import { applyDraft, cellKey, displayedAssignments, sampleShiftChanges, savedAssignments } from './domain/draft'
import type { CellChange, Draft, Schedule } from './domain/draft'

type WriteAction = 'save' | 'publish'
type Feedback =
  | 'saveFailed'
  | 'publishFailed'
  | 'savedMessage'
  | 'publishedMessage'
  | 'tooManyChanges'
  | 'sampleFilled'
  | 'sampleFull'

interface SavedRevision {
  revision: number
  publishedAt: string | null
}

function toInput(change: CellChange): ShiftChangeInput {
  const { address, shift } = change

  if (!shift) return { ...address, action: 'CLEAR' }

  return shift.templateId
    ? { ...address, action: 'UPSERT', templateId: shift.templateId }
    : {
        ...address,
        action: 'UPSERT',
        startMinute: shift.startMinute,
        endMinute: shift.endMinute
      }
}

export function useScheduleDraft(range: ComputedRef<CalendarRange>) {
  const snapshot = shallowRef<Schedule | null>(null)
  const version = shallowRef<SavedRevision | null>(null)
  const draft = shallowRef<Draft>(new Map())
  const loading = ref(true)
  const loadFailed = ref(false)
  const writing = ref<WriteAction | null>(null)
  const conflicted = ref(false)
  const feedback = ref<Feedback | null>(null)
  let request = 0

  const dirty = computed(() => draft.value.size > 0)
  const baseline = computed(() => savedAssignments(snapshot.value?.shifts ?? []))
  const assignments = computed(() => displayedAssignments(baseline.value, draft.value, range.value.days))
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
    const sequence = ++request
    const { from, to } = range.value
    loading.value = true
    loadFailed.value = false

    try {
      const { data } = await apolloClient.query({
        query: ReadScheduleDocument,
        variables: { from, to },
        fetchPolicy: 'no-cache'
      })

      if (sequence !== request) return

      if (!data?.schedule) {
        loadFailed.value = true
        return
      }

      snapshot.value = data.schedule

      if (dirty.value && !reconcile && version.value && version.value.revision !== data.schedule.revision) {
        conflicted.value = true
        return
      }

      version.value = { revision: data.schedule.revision, publishedAt: data.schedule.publishedAt ?? null }
      conflicted.value = false

      if (reconcile) feedback.value = null
    } catch {
      if (sequence === request) loadFailed.value = true
    } finally {
      if (sequence === request) loading.value = false
    }
  }

  watch(
    () => [range.value.from, range.value.to],
    async () => {
      snapshot.value = null
      await load()
    },
    { immediate: true }
  )

  onScopeDispose(() => {
    request += 1
  })

  function update(changes: readonly CellChange[]): boolean {
    if (!snapshot.value || busy.value || loadFailed.value || !changes.length) return false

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
    const current = snapshot.value

    if (current) {
      const dates = new Set(range.value.days)
      const shifts = new Map(current.shifts.map((shift) => [cellKey(shift), shift]))

      for (const { address, shift } of draft.value.values()) {
        if (!dates.has(address.date)) continue

        if (shift) shifts.set(cellKey(address), { ...address, ...shift })
        else shifts.delete(cellKey(address))
      }

      snapshot.value = { ...current, ...revision, shifts: [...shifts.values()] }
    }

    version.value = revision
    draft.value = new Map()
  }

  function recordFailure(error: unknown, failure: Feedback): void {
    if (
      CombinedGraphQLErrors.is(error) &&
      error.errors.some(({ extensions }) => extensions?.['code'] === 'SCHEDULE_CONFLICT')
    ) {
      conflicted.value = true
    } else {
      feedback.value = failure
    }
  }

  async function save(): Promise<void> {
    if (!version.value || !canSave.value) return

    const expectedRevision = version.value.revision
    const changes = [...draft.value.values()].map(toInput)
    writing.value = 'save'
    feedback.value = null

    try {
      const { data } = await apolloClient.mutate({
        mutation: SaveScheduleDocument,
        variables: { input: { expectedRevision, changes } },
        fetchPolicy: 'no-cache'
      })

      if (!data?.saveSchedule) {
        feedback.value = 'saveFailed'
        return
      }

      acknowledge({ revision: data.saveSchedule.revision, publishedAt: data.saveSchedule.publishedAt ?? null })
      feedback.value = 'savedMessage'
    } catch (error) {
      recordFailure(error, 'saveFailed')
    } finally {
      writing.value = null
    }
  }

  async function publish(): Promise<void> {
    if (!version.value || !canPublish.value) return

    const expectedRevision = version.value.revision
    writing.value = 'publish'
    feedback.value = null

    try {
      const { data } = await apolloClient.mutate({
        mutation: PublishScheduleDocument,
        variables: { input: { expectedRevision } },
        fetchPolicy: 'no-cache'
      })

      if (!data?.publishSchedule) {
        feedback.value = 'publishFailed'
        return
      }

      acknowledge({ revision: data.publishSchedule.revision, publishedAt: data.publishSchedule.publishedAt ?? null })
      feedback.value = 'publishedMessage'
    } catch (error) {
      recordFailure(error, 'publishFailed')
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
    save,
    publish
  }
}
