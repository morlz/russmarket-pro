import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import type { INestApplication } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { createClient } from 'graphql-ws'
import { AppModule } from '../app.module.js'
import type { PrismaService } from '../prisma/prisma.service.js'
import type { ScheduleRevision } from './models/schedule.model.js'
import { scheduleListenerApplication } from './schedule-notifications.js'

const query = 'subscription LiveSchedule { scheduleChanges { revision publishedAt } }'

interface Notice {
  scheduleChanges: ScheduleRevision
}

interface NoticeFrame {
  data?: Notice | null | undefined
  errors?: readonly unknown[] | undefined
}

interface ScheduleWrites {
  save(revision: number, changes: readonly Record<string, unknown>[]): Promise<Record<string, unknown>>
  publish(revision: number): Promise<Record<string, unknown>>
}

async function within<T>(pending: Promise<T>): Promise<T> {
  const stop = new AbortController()
  try {
    return await Promise.race([
      pending,
      delay(6_000, undefined, { signal: stop.signal }).then(() => {
        throw new Error('Timed out waiting for a schedule subscription event')
      })
    ])
  } finally {
    stop.abort()
  }
}

async function revisionFrom(pending: Promise<IteratorResult<NoticeFrame>>): Promise<ScheduleRevision> {
  const result = await within(pending)
  assert.equal(result.done, false)
  assert.equal(result.value.errors, undefined)
  const revision = result.value.data?.scheduleChanges
  assert.ok(revision)
  return revision
}

function listeners(database: PrismaService): Promise<{ pid: number }[]> {
  return database.$queryRaw<{ pid: number }[]>`
    SELECT pid FROM pg_stat_activity
    WHERE datname = current_database() AND application_name = ${scheduleListenerApplication}
  `
}

async function assertQuiet(pending: Promise<IteratorResult<NoticeFrame>>): Promise<void> {
  assert.equal(await Promise.race([pending.then(() => true), delay(150, false)]), false)
}

async function startReader(port = 0): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule)
  try {
    await app.listen(port, '127.0.0.1')
    return app
  } catch (error) {
    await app.close()
    throw error
  }
}

export async function verifyScheduleSubscriptions(
  database: PrismaService,
  writes: ScheduleWrites,
  initialRevision: Record<string, unknown>
): Promise<void> {
  assert.equal(initialRevision['revision'], 8)
  let reader: INestApplication | undefined = await startReader()
  try {
    const socketUrl = new URL('/graphql', await reader.getUrl())
    socketUrl.protocol = 'ws:'
    const port = Number(socketUrl.port)
    const client = createClient({
      url: socketUrl.href,
      connectionAckWaitTimeout: 2_000,
      retryAttempts: 12,
      shouldRetry: () => true,
      retryWait: async () => {
        await delay(100)
      }
    })
    try {
      const stream = client.iterate<Notice>({ query })
      assert.deepEqual(await revisionFrom(stream.next()), initialRevision)

      const second = client.iterate<Notice>({ query })
      assert.deepEqual(await revisionFrom(second.next()), initialRevision)
      assert.equal((await listeners(database)).length, 1)
      await second.return?.()

      const change = { action: 'UPSERT', date: '2040-01-02', employeeId: 'alina', templateId: 'day' }
      const awaitingSave = stream.next()
      const saved = await writes.save(8, [change])
      assert.deepEqual(saved, { revision: 9, publishedAt: null })
      assert.deepEqual(await revisionFrom(awaitingSave), saved)

      const awaitingPublish = stream.next()
      assert.deepEqual(await writes.save(9, [change]), saved)
      await assertQuiet(awaitingPublish)
      const published = await writes.publish(9)
      assert.equal(published['revision'], 10)
      assert.equal(typeof published['publishedAt'], 'string')
      assert.deepEqual(await revisionFrom(awaitingPublish), published)

      const catchingUp = stream.next()
      assert.deepEqual(await writes.publish(9), published)
      await assertQuiet(catchingUp)
      const [listener] = await listeners(database)
      assert.ok(listener)
      const [terminated] = await database.$queryRaw<{ terminated: boolean }[]>`
        SELECT pg_terminate_backend(${listener.pid}::int) AS terminated
      `
      assert.equal(terminated?.terminated, true)

      const latest = await writes.save(10, [{ ...change, templateId: 'evening' }])
      assert.deepEqual(latest, { revision: 11, publishedAt: null })
      assert.deepEqual(await revisionFrom(catchingUp), latest)

      const reconnecting = stream.next()
      const previousReader = reader
      reader = undefined
      await previousReader.close()
      const publishedWhileOffline = await writes.publish(11)
      assert.equal(publishedWhileOffline['revision'], 12)
      reader = await startReader(port)
      assert.deepEqual(await revisionFrom(reconnecting), publishedWhileOffline)

      const idle = stream.next()
      await client.dispose()
      assert.equal((await within(idle)).done, true)
      for (let attempt = 0; attempt < 30; attempt++) {
        if (!(await listeners(database)).length) break
        await delay(50)
      }
      assert.equal((await listeners(database)).length, 0)
    } finally {
      await client.dispose()
    }
  } finally {
    await reader?.close()
  }
}
