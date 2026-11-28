import { filter, firstValueFrom, ReplaySubject } from 'rxjs'
import type { Observable, Subscription } from 'rxjs'
import type { ScheduleRevision } from './models/schedule.model.js'

interface ScheduleChange {
  scheduleChanges: ScheduleRevision
}

export class ScheduleChangeIterator implements AsyncIterableIterator<ScheduleChange, undefined, undefined> {
  private readonly latest = new ReplaySubject<ScheduleRevision>(1)
  private readonly upstream: Subscription
  private revision = -1

  constructor(revisions: Observable<ScheduleRevision>) {
    this.upstream = revisions.subscribe(this.latest)
  }

  [Symbol.asyncIterator](): this {
    return this
  }

  async next(): Promise<IteratorResult<ScheduleChange, undefined>> {
    while (this.isOpen()) {
      const revision = await firstValueFrom(
        this.latest.pipe(filter((candidate) => candidate.revision > this.revision)),
        { defaultValue: undefined }
      )
      if (!revision || !this.isOpen()) break
      if (revision.revision <= this.revision) continue

      this.revision = revision.revision
      return { done: false, value: { scheduleChanges: revision } }
    }

    return { done: true, value: undefined }
  }

  return(): Promise<IteratorResult<ScheduleChange, undefined>> {
    this.latest.complete()
    this.upstream.unsubscribe()
    return Promise.resolve({ done: true, value: undefined })
  }

  private isOpen(): boolean {
    return !this.upstream.closed
  }
}
