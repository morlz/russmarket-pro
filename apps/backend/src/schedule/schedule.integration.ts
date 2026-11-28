import 'reflect-metadata'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { NestFactory } from '@nestjs/core'
import { AppModule } from '../app.module.js'
import { PrismaService } from '../prisma/prisma.service.js'
import { verifyScheduleSubscriptions } from './schedule-subscriptions.integration.js'
import { defaultScheduleId } from './schedule-workspace.js'

const readSchedule = `
  query ReadSchedule($from: String!, $to: String!) {
    schedule(from: $from, to: $to) {
      revision
      publishedAt
      employees { id avatarKey role weeklyHours }
      templates { id kind startMinute endMinute }
      shifts { employeeId date startMinute endMinute templateId }
    }
  }
`

const saveSchedule = `
  mutation SaveSchedule($input: SaveScheduleInput!) {
    saveSchedule(input: $input) { revision publishedAt }
  }
`

const publishSchedule = `
  mutation PublishSchedule($input: PublishScheduleInput!) {
    publishSchedule(input: $input) { revision publishedAt }
  }
`

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function resultData(result: Record<string, unknown>, field: string): Record<string, unknown> {
  assert.equal(result['errors'], undefined, JSON.stringify(result['errors']))
  const data = result['data']
  assert(isRecord(data))
  const value = data[field]
  assert(isRecord(value))
  return value
}

function assertErrorCode(result: Record<string, unknown>, code: string): void {
  const errors = result['errors']
  assert(Array.isArray(errors), JSON.stringify(result))
  const error: unknown = errors[0]
  assert(isRecord(error))
  const extensions = error['extensions']
  assert(isRecord(extensions))
  assert.equal(extensions['code'], code)
}

async function callGraphQL(
  endpoint: URL,
  query: string,
  variables: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(8000)
  })

  const data: unknown = await response.json()
  assert.equal(response.status, 200, JSON.stringify(data))
  assert(isRecord(data))
  return data
}

async function assertReadiness(endpoint: URL, ready: boolean): Promise<void> {
  const health = await fetch(new URL('/healthz', endpoint), { signal: AbortSignal.timeout(8000) })
  assert.equal(health.status, ready ? 200 : 503)
  const status = await callGraphQL(endpoint, '{ workspaceReady }', {})
  assert.deepEqual(status['data'], { workspaceReady: ready })
}

await test('GraphQL reads seeded data, saves batches atomically, and publishes a saved revision', async (context) => {
  const testDatabaseUrl = process.env['SCHEDULE_TEST_DATABASE_URL']
  assert(testDatabaseUrl, 'Set SCHEDULE_TEST_DATABASE_URL to a freshly migrated disposable PostgreSQL database.')
  process.env['DATABASE_URL'] = testDatabaseUrl

  const app = await NestFactory.create(AppModule)

  try {
    await app.listen(0, '127.0.0.1')
    const endpoint = new URL('/graphql', await app.getUrl())

    const read = (from = '2028-02-29', to = '2028-03-02') => callGraphQL(endpoint, readSchedule, { from, to })
    const save = (expectedRevision: number, changes: readonly Record<string, unknown>[]) =>
      callGraphQL(endpoint, saveSchedule, { input: { expectedRevision, changes } })
    const publish = (expectedRevision: number) =>
      callGraphQL(endpoint, publishSchedule, { input: { expectedRevision } })

    const initial = resultData(await read(), 'schedule')
    assert.equal(initial['revision'], 0, 'Use a fresh disposable database.')
    assert.deepEqual(initial['shifts'], [])
    await assertReadiness(endpoint, true)

    const prisma = app.get(PrismaService)
    const movedWorkspaceId = 'readiness-check'
    await prisma.schedule.update({ where: { id: defaultScheduleId }, data: { id: movedWorkspaceId } })
    try {
      await assertReadiness(endpoint, false)
    } finally {
      await prisma.schedule.update({ where: { id: movedWorkspaceId }, data: { id: defaultScheduleId } })
    }
    await assertReadiness(endpoint, true)

    assert.deepEqual(
      initial['employees'],
      ['alina', 'timur', 'viktoria', 'artem', 'polina', 'kirill', 'darya', 'egor'].map((id) => ({
        id,
        avatarKey: id,
        role: 'AGENT',
        weeklyHours: 24
      }))
    )
    assert.deepEqual(initial['templates'], [
      { id: 'morning', kind: 'MORNING', startMinute: 420, endMinute: 900 },
      { id: 'day', kind: 'DAY', startMinute: 600, endMinute: 1080 },
      { id: 'evening', kind: 'EVENING', startMinute: 900, endMinute: 1380 }
    ])
    assertErrorCode(await read('2027-02-29', '2027-03-01'), 'BAD_USER_INPUT')
    assertErrorCode(await publish(0), 'BAD_USER_INPUT')
    assert.deepEqual(resultData(await save(0, []), 'saveSchedule'), { revision: 1, publishedAt: null })

    const templateChange = { action: 'UPSERT', employeeId: 'alina', date: '2028-02-29', templateId: 'day' }
    const otherChange = { ...templateChange, employeeId: 'timur', templateId: 'morning' }

    assertErrorCode(await save(1, [templateChange, { ...otherChange, employeeId: 'unknown' }]), 'BAD_USER_INPUT')
    assertErrorCode(await save(1, [templateChange, { ...otherChange, templateId: 'unknown' }]), 'BAD_USER_INPUT')
    assertErrorCode(await save(1, [{ ...templateChange, employeeId: 'alina\0' }]), 'BAD_USER_INPUT')
    assertErrorCode(await save(1, [{ ...templateChange, templateId: 'day\0' }]), 'BAD_USER_INPUT')
    assertErrorCode(await save(1, [templateChange, templateChange]), 'BAD_USER_INPUT')
    const unchanged = resultData(await read(), 'schedule')
    assert.equal(unchanged['revision'], 1)
    assert.deepEqual(unchanged['shifts'], [])

    const [first, second] = await Promise.all([save(1, [templateChange]), save(1, [otherChange])])
    const firstWon = first['errors'] === undefined
    assert.deepEqual(resultData(firstWon ? first : second, 'saveSchedule'), { revision: 2, publishedAt: null })
    assertErrorCode(firstWon ? second : first, 'SCHEDULE_CONFLICT')

    const winner = firstWon ? templateChange : otherChange
    const raced = resultData(await read('2028-02-29', '2028-02-29'), 'schedule')
    assert.deepEqual(raced['shifts'], [
      {
        employeeId: winner.employeeId,
        date: winner.date,
        templateId: winner.templateId,
        startMinute: firstWon ? 600 : 420,
        endMinute: firstWon ? 1080 : 900
      }
    ])

    const [published, replay] = await Promise.all([publish(2), publish(2)])
    const publishedState = resultData(published, 'publishSchedule')
    assert.equal(publishedState['revision'], 3)
    const publishedAt = publishedState['publishedAt']
    assert(typeof publishedAt === 'string')
    assert.equal(new Date(publishedAt).toISOString(), publishedAt)
    assert.deepEqual(resultData(replay, 'publishSchedule'), publishedState)
    assert.deepEqual(resultData(await publish(3), 'publishSchedule'), publishedState)
    assert.deepEqual(resultData(await save(3, []), 'saveSchedule'), publishedState)
    assertErrorCode(await save(2, []), 'SCHEDULE_CONFLICT')

    const emptyClear = { action: 'CLEAR', employeeId: 'egor', date: '2028-02-29' }
    const [sameAssignment, sameClear] = await Promise.all([save(3, [winner]), save(3, [emptyClear])])
    assert.deepEqual(resultData(sameAssignment, 'saveSchedule'), publishedState)
    assert.deepEqual(resultData(sameClear, 'saveSchedule'), publishedState)
    assert.deepEqual(resultData(await save(3, [winner, emptyClear]), 'saveSchedule'), publishedState)
    assertErrorCode(await save(2, [winner]), 'SCHEDULE_CONFLICT')
    assertErrorCode(await save(2, [emptyClear]), 'SCHEDULE_CONFLICT')

    const custom = { action: 'UPSERT', employeeId: 'egor', date: '2028-03-02', startMinute: 1380, endMinute: 360 }
    const clear = { action: 'CLEAR', employeeId: winner.employeeId, date: winner.date }
    const outside = { ...templateChange, date: '2028-03-03' }
    const [changed, noOp] = await Promise.all([save(3, [clear, custom, outside]), save(3, [emptyClear])])
    assert.deepEqual(resultData(changed, 'saveSchedule'), {
      revision: 4,
      publishedAt: null
    })

    if (noOp['errors'] !== undefined) {
      assertErrorCode(noOp, 'SCHEDULE_CONFLICT')
    } else {
      assert.deepEqual(resultData(noOp, 'saveSchedule'), publishedState)
    }

    const saved = resultData(await read(), 'schedule')
    assert.equal(saved['revision'], 4)
    assert.equal(saved['publishedAt'], null)
    assert.deepEqual(saved['shifts'], [
      { employeeId: 'egor', date: '2028-03-02', startMinute: 1380, endMinute: 360, templateId: null }
    ])

    const replacement = { action: 'UPSERT', employeeId: 'egor', date: '2028-03-02', templateId: 'evening' }
    assert.deepEqual(resultData(await save(4, [replacement]), 'saveSchedule'), { revision: 5, publishedAt: null })
    assert.deepEqual(resultData(await read(), 'schedule')['shifts'], [
      { employeeId: 'egor', date: '2028-03-02', startMinute: 900, endMinute: 1380, templateId: 'evening' }
    ])

    const sameTimesCustom = { ...custom, startMinute: 900, endMinute: 1380 }
    assert.deepEqual(resultData(await save(5, [sameTimesCustom]), 'saveSchedule'), { revision: 6, publishedAt: null })
    assert.deepEqual(resultData(await read(), 'schedule')['shifts'], [
      { employeeId: 'egor', date: '2028-03-02', startMinute: 900, endMinute: 1380, templateId: null }
    ])

    const changedTimes = { ...sameTimesCustom, endMinute: 1395 }
    assert.deepEqual(resultData(await save(6, [changedTimes]), 'saveSchedule'), { revision: 7, publishedAt: null })
    assert.deepEqual(resultData(await save(7, [changedTimes]), 'saveSchedule'), { revision: 7, publishedAt: null })
    assert.deepEqual(resultData(await read(), 'schedule')['shifts'], [
      { employeeId: 'egor', date: '2028-03-02', startMinute: 900, endMinute: 1395, templateId: null }
    ])
    assertErrorCode(await publish(2), 'SCHEDULE_CONFLICT')

    const contestedChange = { ...templateChange, date: '2028-12-31' }
    const [contestedSave, contestedPublish] = await Promise.all([save(7, [contestedChange]), publish(7)])
    const saveWon = contestedSave['errors'] === undefined
    assertErrorCode(saveWon ? contestedPublish : contestedSave, 'SCHEDULE_CONFLICT')
    const winningRevision = saveWon
      ? resultData(contestedSave, 'saveSchedule')
      : resultData(contestedPublish, 'publishSchedule')
    assert.equal(winningRevision['revision'], 8)
    assert.equal(typeof winningRevision['publishedAt'] === 'string', !saveWon)
    const contestedSchedule = resultData(await read(contestedChange.date, contestedChange.date), 'schedule')
    assert.equal(contestedSchedule['revision'], 8)
    assert.equal(contestedSchedule['publishedAt'], winningRevision['publishedAt'])
    assert.deepEqual(
      contestedSchedule['shifts'],
      saveWon
        ? [
            {
              employeeId: contestedChange.employeeId,
              date: contestedChange.date,
              templateId: contestedChange.templateId,
              startMinute: 600,
              endMinute: 1080
            }
          ]
        : []
    )
    await context.test('streams committed revisions across API instances and catches up after reconnect', async () => {
      await verifyScheduleSubscriptions(
        prisma,
        {
          async save(revision, changes) {
            return resultData(await save(revision, changes), 'saveSchedule')
          },
          async publish(revision) {
            return resultData(await publish(revision), 'publishSchedule')
          }
        },
        winningRevision
      )
    })
  } finally {
    await app.close()
  }
})
