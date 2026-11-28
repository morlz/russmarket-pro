import { Injectable, Logger } from '@nestjs/common'
import type { OnApplicationShutdown } from '@nestjs/common'
import { Client } from 'pg'
import { distinctUntilChanged, Observable, ReplaySubject, retry, share, takeUntil, timer } from 'rxjs'
import type { Subscriber } from 'rxjs'
import { postgresConnectionOptions, PrismaService } from '../prisma/prisma.service.js'
import { revisionView } from './models/schedule.model.js'
import type { ScheduleRevision } from './models/schedule.model.js'
import { ScheduleChangeIterator } from './schedule-change-iterator.js'
import { scheduleChangeChannel, scheduleListenerApplication } from './schedule-notifications.js'
import { defaultScheduleId } from './schedule-workspace.js'

@Injectable()
export class ScheduleChangesService implements OnApplicationShutdown {
  private readonly logger = new Logger(ScheduleChangesService.name)
  private readonly shutdown = new ReplaySubject<void>(1)
  private readonly pendingClosures = new Set<Promise<void>>()
  private readonly revisions = new Observable<ScheduleRevision>((subscriber) => this.listen(subscriber)).pipe(
    retry({
      delay: (_, attempt) => {
        if (attempt === 1) this.logger.warn('Schedule updates lost their PostgreSQL listener. Reconnecting.')
        return timer(Math.min(1_000 * 2 ** (attempt - 1), 10_000))
      },
      resetOnSuccess: true
    }),
    distinctUntilChanged((previous, next) => previous.revision === next.revision),
    takeUntil(this.shutdown),
    share({ connector: () => new ReplaySubject<ScheduleRevision>(1) })
  )

  constructor(private readonly database: PrismaService) {}

  subscribe(): ScheduleChangeIterator {
    return new ScheduleChangeIterator(this.revisions)
  }

  // Let GraphQL close its sockets first so active operations reconnect after a restart.
  async onApplicationShutdown(): Promise<void> {
    this.shutdown.next()
    this.shutdown.complete()
    await Promise.all(this.pendingClosures)
  }

  private listen(subscriber: Subscriber<ScheduleRevision>): () => void {
    const client = new Client({
      ...postgresConnectionOptions(),
      application_name: scheduleListenerApplication,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10_000
    })
    let listening = false
    let reading = false
    let invalidated = false
    const isOpen = () => !subscriber.closed

    const refresh = async (): Promise<void> => {
      invalidated = true
      if (!listening || reading || !isOpen()) return
      reading = true

      try {
        while (invalidated && isOpen()) {
          invalidated = false
          const current = await this.database.schedule.findUniqueOrThrow({
            where: { id: defaultScheduleId },
            select: { revision: true, publishedAt: true }
          })
          subscriber.next(revisionView(current))
        }
      } catch (error) {
        subscriber.error(error)
      } finally {
        reading = false
      }
    }

    client.on('notification', ({ channel }) => {
      if (channel === scheduleChangeChannel) void refresh()
    })
    client.on('error', (error) => {
      subscriber.error(error)
    })
    client.on('end', () => {
      if (!subscriber.closed) subscriber.error(new Error('PostgreSQL listener closed'))
    })

    void client
      .connect()
      .then(async () => {
        if (subscriber.closed) return
        await client.query('LISTEN ' + scheduleChangeChannel)
        listening = true
        await refresh()
      })
      .catch((error: unknown) => {
        subscriber.error(error)
      })

    return () => {
      const closed = client.end().catch(() => {
        this.logger.warn('PostgreSQL schedule listener could not close cleanly.')
      })
      this.pendingClosures.add(closed)
      void closed.then(() => {
        this.pendingClosures.delete(closed)
      })
    }
  }
}
