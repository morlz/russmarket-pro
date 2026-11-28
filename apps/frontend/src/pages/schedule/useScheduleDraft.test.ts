import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { TestContext } from 'node:test'
import { computed, effectScope, nextTick, ref } from 'vue'
import { calendarRange } from './domain/calendar.ts'
import type { CalendarRange } from './domain/calendar'
import { cellKey } from './domain/draft.ts'
import type { CellChange, Schedule } from './domain/draft'
import type { ScheduleTransport } from './graphql/schedule-transport'
import { useScheduleDraft } from './useScheduleDraft.ts'

type WriteResult = Awaited<ReturnType<ScheduleTransport['save']>>
interface PendingRead {
  range: CalendarRange
  signal: AbortSignal
  resolve(value: Schedule | null): void
}
interface PendingWrite {
  revision: number
  changes: readonly CellChange[]
  resolve(value: WriteResult): void
  reject(error: Error): void
}

const first = '2026-06-01'
const second = '2026-06-08'
const third = '2026-06-15'
const cell = { date: first, employeeId: 'alina' }
const shift = { templateId: 'morning', startMinute: 420, endMinute: 900 }
const change = { address: cell, shift }

function schedule(revision: number, shifts: Schedule['shifts'] = []): Schedule {
  return { id: 'default', revision, shifts, publishedAt: null, employees: [], templates: [] }
}

function createDraft(context: TestContext) {
  const reads: PendingRead[] = []
  const writes: PendingWrite[] = []
  const anchor = ref(first)
  const range = computed(() => calendarRange(anchor.value, 'week'))
  let onRevision: ((revision: number) => void) | undefined
  const transport: ScheduleTransport = {
    read: (range, signal) => new Promise((resolve) => reads.push({ range, signal, resolve })),
    subscribe(notify) {
      onRevision = notify
      return () => {
        onRevision = undefined
      }
    },
    save: (revision, changes) => new Promise((resolve, reject) => writes.push({ revision, changes, resolve, reject })),
    publish: (revision) => new Promise((resolve, reject) => writes.push({ revision, changes: [], resolve, reject }))
  }
  const scope = effectScope()
  const draft = scope.run(() => useScheduleDraft(range, transport))

  assert.ok(draft)
  context.after(() => {
    scope.stop()
  })
  function announce(revision: number): void {
    onRevision?.(revision)
  }

  return { anchor, draft, reads, writes, scope, announce }
}

await test('a different anchor within the same period keeps the loaded snapshot without another read', async (context) => {
  const { anchor, draft, reads } = createDraft(context)
  const initial = schedule(1)
  const read = reads[0]
  assert.ok(read)
  read.resolve(initial)
  await nextTick()

  anchor.value = '2026-06-04'
  await nextTick()
  assert.equal(reads.length, 1)
  assert.equal(draft.snapshot.value, initial)
  assert.equal(draft.loading.value, false)
})

await test('superseded reads and reads after disposal cannot replace the active snapshot', async (context) => {
  const { anchor, draft, reads, scope } = createDraft(context)
  const stale = reads[0]
  assert.ok(stale)
  anchor.value = second
  await nextTick()

  const current = reads[1]
  assert.ok(current)
  assert.ok(stale.signal.aborted)
  stale.resolve(schedule(1))
  await nextTick()
  assert.equal(draft.snapshot.value, null)
  assert.ok(draft.loading.value)

  current.resolve(schedule(2))
  await nextTick()
  assert.deepEqual(draft.version.value, { revision: 2, publishedAt: null })
  anchor.value = third
  await nextTick()
  const last = reads[2]
  assert.ok(last)
  scope.stop()
  assert.ok(last.signal.aborted)
  last.resolve(schedule(3))
  await nextTick()
  assert.deepEqual(draft.version.value, { revision: 2, publishedAt: null })
})

await test('a period change during Save starts only the latest read after acknowledgement', async (context) => {
  const { anchor, draft, reads, writes } = createDraft(context)
  const initial = reads[0]
  assert.ok(initial)
  initial.resolve(schedule(1))
  await nextTick()

  assert.ok(draft.update([change]))
  const pending = draft.save()
  const write = writes[0]
  assert.ok(write)
  assert.equal(write.revision, 1)
  assert.deepEqual(write.changes, [change])
  anchor.value = second
  await nextTick()
  anchor.value = third
  await nextTick()
  assert.equal(reads.length, 1)
  assert.equal(Boolean(draft.snapshot.value), false)
  assert.ok(draft.loading.value)
  assert.equal(draft.update([change]), false)

  write.resolve({ revision: 2, publishedAt: null })
  await pending
  await nextTick()
  const refreshed = reads[1]
  assert.ok(refreshed)
  assert.equal(reads.length, 2)
  assert.equal(refreshed.range.from, third)
  assert.equal(draft.version.value?.revision, 2)
  refreshed.resolve(schedule(2))
  await nextTick()
  assert.equal(draft.snapshot.value?.revision, 2)
  assert.equal(draft.dirty.value, false)
  assert.equal(draft.conflicted.value, false)
  assert.equal(draft.feedback.value, 'savedMessage')
})

await test('a lost Save response retains edits until conflict refresh verifies them on the server', async (context) => {
  const { draft, reads, writes } = createDraft(context)
  const initial = reads[0]
  assert.ok(initial)
  initial.resolve(schedule(1))
  await nextTick()
  assert.ok(draft.update([change]))

  const saving = draft.save()
  const timeout = writes[0]
  assert.ok(timeout)
  timeout.reject(new Error('deadline elapsed'))
  await saving
  assert.equal(draft.feedback.value, 'saveFailed')
  assert.ok(draft.dirty.value)
  assert.deepEqual(draft.assignments.value.get(cellKey(cell)), shift)

  const retrying = draft.save()
  const conflict = writes[1]
  assert.ok(conflict)
  conflict.resolve('conflict')
  await retrying
  assert.ok(draft.conflicted.value)
  assert.equal(draft.canSave.value, false)

  const reconciling = draft.load(true)
  const refreshed = reads[1]
  assert.ok(refreshed)
  refreshed.resolve(schedule(2, [{ ...cell, ...shift }]))
  await reconciling
  assert.equal(draft.version.value?.revision, 2)
  assert.equal(draft.dirty.value, false)
  assert.equal(draft.conflicted.value, false)
  assert.ok(draft.canPublish.value)
})

await test('matching and older subscription notices are ignored while clean tabs catch up to newer revisions', async (context) => {
  const { draft, reads, scope, announce } = createDraft(context)
  const initial = reads[0]
  assert.ok(initial)
  announce(1)
  initial.resolve(schedule(1))
  await nextTick()
  assert.equal(reads.length, 1)

  announce(2)
  announce(3)
  await nextTick()
  const update = reads[1]
  assert.ok(update)
  assert.equal(update.range.from, first)
  announce(4)
  update.resolve(schedule(3))
  await Promise.resolve()
  await nextTick()

  const catchup = reads[2]
  assert.ok(catchup)
  catchup.resolve(schedule(4, [{ ...cell, ...shift }]))
  await nextTick()
  assert.deepEqual(draft.assignments.value.get(cellKey(cell)), shift)
  announce(3)
  announce(4)
  await nextTick()
  assert.equal(reads.length, 3)

  scope.stop()
  announce(5)
  await nextTick()
  assert.equal(reads.length, 3)
})

await test('own Save and Publish announcements wait for their acknowledgements', async (context) => {
  const { draft, reads, writes, announce } = createDraft(context)
  const initial = reads[0]
  assert.ok(initial)
  initial.resolve(schedule(1))
  await nextTick()
  assert.ok(draft.update([change]))

  const saving = draft.save()
  announce(2)
  await nextTick()
  assert.equal(draft.conflicted.value, false)
  const save = writes[0]
  assert.ok(save)
  save.resolve({ revision: 2, publishedAt: null })
  await saving
  await nextTick()
  assert.equal(reads.length, 1)
  assert.ok(draft.canPublish.value)

  const publishing = draft.publish()
  announce(3)
  await nextTick()
  const publish = writes[1]
  assert.ok(publish)
  const publishedAt = '2026-06-01T12:00:00.000Z'
  publish.resolve({ revision: 3, publishedAt })
  await publishing
  await nextTick()
  assert.equal(reads.length, 1)
  assert.equal(draft.conflicted.value, false)
  assert.deepEqual(draft.version.value, { revision: 3, publishedAt })
})

await test('a refresh older than an announced revision preserves even locally matching draft entries', async (context) => {
  const { draft, reads, announce } = createDraft(context)
  const initial = reads[0]
  assert.ok(initial)
  initial.resolve(schedule(1))
  await nextTick()
  assert.ok(draft.update([change]))
  announce(2)
  await nextTick()
  assert.ok(draft.conflicted.value)
  assert.equal(reads.length, 1)

  const staleRefresh = draft.load(true)
  announce(3)
  const matching = reads[1]
  assert.ok(matching)
  matching.resolve(schedule(2, [{ ...cell, ...shift }]))
  await staleRefresh
  assert.ok(draft.dirty.value)
  assert.ok(draft.conflicted.value)
  assert.equal(draft.canSave.value, false)

  const refresh = draft.load(true)
  const current = reads[2]
  assert.ok(current)
  current.resolve(schedule(3))
  await refresh
  assert.deepEqual(draft.assignments.value.get(cellKey(cell)), shift)
  assert.equal(draft.conflicted.value, false)
  assert.ok(draft.canSave.value)
})

await test('an unsuccessful automatic refresh retries only after a fresh announcement', async (context) => {
  const { draft, reads, announce } = createDraft(context)
  const initial = reads[0]
  assert.ok(initial)
  initial.resolve(null)
  await nextTick()

  announce(2)
  await nextTick()
  const automatic = reads[1]
  assert.ok(automatic)
  automatic.resolve(null)
  await nextTick()
  assert.ok(draft.loadFailed.value)
  assert.equal(reads.length, 2)

  announce(2)
  await nextTick()
  const current = reads[2]
  assert.ok(current)
  current.resolve(schedule(2))
  await nextTick()
  assert.equal(draft.loadFailed.value, false)
  assert.equal(draft.version.value?.revision, 2)

  announce(2)
  await nextTick()
  assert.equal(reads.length, 3)
})

await test('a committed publication clears the lost response error on refresh', async (context) => {
  const { draft, reads, writes, announce } = createDraft(context)
  const initial = reads[0]
  assert.ok(initial)
  initial.resolve(schedule(1))
  await nextTick()

  const publishing = draft.publish()
  const write = writes[0]
  assert.ok(write)
  announce(2)
  write.resolve(null)
  await publishing
  await nextTick()
  assert.equal(draft.feedback.value, 'publishFailed')

  const refreshed = reads[1]
  assert.ok(refreshed)
  const publishedAt = '2026-06-01T12:00:00.000Z'
  refreshed.resolve({ ...schedule(2), publishedAt })
  await nextTick()
  assert.deepEqual(draft.version.value, { revision: 2, publishedAt })
  assert.equal(draft.feedback.value, null)
  assert.equal(draft.canPublish.value, false)
})
