import { Injectable } from '@nestjs/common'
import { Prisma } from '../prisma/generated/client.js'
import type { Schedule } from '../prisma/generated/client.js'
import { PrismaService } from '../prisma/prisma.service.js'
import type { SaveScheduleInput } from './inputs/schedule.input.js'
import {
  ScheduleEmployee,
  ScheduleRevision,
  ScheduleShift,
  ScheduleShiftTemplate,
  ScheduleView
} from './models/schedule.model.js'
import { applyScheduleChanges } from './schedule-changes.js'
import { invalidScheduleInput, scheduleConflict } from './schedule-error.js'
import { parseChanges, parseRange, validateRevision } from './schedule-input.js'
import { defaultScheduleId } from './schedule-workspace.js'

const defaultSchedule = { id: defaultScheduleId }

type StoredRevision = Pick<Schedule, 'revision' | 'publishedAt'>

function revisionView(schedule: StoredRevision): ScheduleRevision {
  return Object.assign(new ScheduleRevision(), {
    revision: schedule.revision,
    publishedAt: schedule.publishedAt?.toISOString() ?? null
  })
}

@Injectable()
export class ScheduleService {
  constructor(private readonly database: PrismaService) {}

  async findRange(from: string, to: string): Promise<ScheduleView> {
    const { start, end } = parseRange(from, to)
    const [schedule, employees, templates, shifts] = await this.database.$transaction(
      [
        this.database.schedule.findUniqueOrThrow({ where: defaultSchedule }),
        this.database.employee.findMany({ orderBy: { displayOrder: 'asc' } }),
        this.database.shiftTemplate.findMany({ orderBy: { kind: 'asc' } }),
        this.database.shift.findMany({
          where: { scheduleId: defaultSchedule.id, date: { gte: start, lt: end } },
          orderBy: [{ date: 'asc' }, { employeeId: 'asc' }]
        })
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead }
    )

    const { revision, publishedAt } = revisionView(schedule)

    return Object.assign(new ScheduleView(), {
      id: schedule.id,
      revision,
      publishedAt,
      employees: employees.map((employee) => Object.assign(new ScheduleEmployee(), employee)),
      templates: templates.map((template) => Object.assign(new ScheduleShiftTemplate(), template)),
      shifts: shifts.map(({ employeeId, date, startMinute, endMinute, templateId }) =>
        Object.assign(new ScheduleShift(), {
          employeeId,
          date: date.toISOString().slice(0, 10),
          startMinute,
          endMinute,
          templateId
        })
      )
    })
  }

  async save(input: SaveScheduleInput): Promise<ScheduleRevision> {
    const { expectedRevision } = input
    validateRevision(expectedRevision)

    const changes = parseChanges(input.changes)

    return this.database.$transaction(async (tx) => {
      // Serialize save and publish decisions without updating the revision for a no-op.
      const [current] = await tx.$queryRaw<StoredRevision[]>`
        SELECT "revision", "publishedAt"
        FROM "schedules"
        WHERE "id" = ${defaultSchedule.id}
        FOR UPDATE
      `

      if (current?.revision !== expectedRevision) {
        throw scheduleConflict()
      }

      const changed = await applyScheduleChanges(tx, defaultSchedule.id, changes)

      if (!changed && current.revision > 0) {
        return revisionView(current)
      }

      const updated = await tx.schedule.update({
        where: { ...defaultSchedule, revision: expectedRevision },
        data: { revision: { increment: 1 }, publishedAt: null }
      })

      return revisionView(updated)
    })
  }

  async publish(expectedRevision: number): Promise<ScheduleRevision> {
    validateRevision(expectedRevision)

    return this.database.$transaction(async (tx) => {
      if (expectedRevision > 0) {
        const [updated] = await tx.schedule.updateManyAndReturn({
          where: { ...defaultSchedule, revision: expectedRevision, publishedAt: null },
          data: { revision: { increment: 1 }, publishedAt: new Date() }
        })

        if (updated) {
          return revisionView(updated)
        }
      }

      const current = await tx.schedule.findUniqueOrThrow({ where: defaultSchedule })

      if (current.publishedAt && [current.revision, current.revision - 1].includes(expectedRevision)) {
        return revisionView(current)
      }

      if (current.revision !== expectedRevision) {
        throw scheduleConflict()
      }

      throw invalidScheduleInput('Save the schedule before publishing.')
    })
  }
}
