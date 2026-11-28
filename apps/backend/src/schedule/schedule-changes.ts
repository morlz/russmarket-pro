import { Prisma } from '../prisma/generated/client.js'
import { invalidScheduleInput } from './schedule-error.js'
import type { ScheduleChange } from './schedule-input.js'

export async function applyScheduleChanges(
  database: Prisma.TransactionClient,
  scheduleId: string,
  changes: readonly ScheduleChange[]
): Promise<boolean> {
  if (changes.length === 0) {
    return false
  }

  const employeeIds = [...new Set(changes.map((change) => change.employeeId))]
  const employeeCount = await database.employee.count({ where: { id: { in: employeeIds } } })

  if (employeeCount !== employeeIds.length) {
    throw invalidScheduleInput('One or more employees do not exist.')
  }

  const templateIds = [...new Set(changes.flatMap((change) => (change.kind === 'template' ? [change.templateId] : [])))]
  const templates = await database.shiftTemplate.findMany({
    where: { id: { in: templateIds } },
    select: { id: true, startMinute: true, endMinute: true }
  })

  if (templates.length !== templateIds.length) {
    throw invalidScheduleInput('One or more shift templates do not exist.')
  }

  const templatesById = new Map(templates.map((template) => [template.id, template]))
  const clears = changes.filter((change) => change.kind === 'clear')
  const assignments = changes.flatMap((change) => {
    if (change.kind === 'clear') {
      return []
    }

    const templateId = change.kind === 'template' ? change.templateId : null
    const times = change.kind === 'template' ? templatesById.get(change.templateId) : change

    if (!times) {
      throw invalidScheduleInput('A shift template no longer exists.')
    }

    const { employeeId, date } = change
    const { startMinute, endMinute } = times
    const workday = date.toISOString().slice(0, 10)

    return [Prisma.sql`(${scheduleId}, ${employeeId}, ${workday}::date, ${startMinute}, ${endMinute}, ${templateId})`]
  })

  let changed = false

  if (clears.length > 0) {
    const deleted = await database.shift.deleteMany({
      where: {
        scheduleId,
        OR: clears.map(({ employeeId, date }) => ({ employeeId, date }))
      }
    })
    changed = deleted.count > 0
  }

  if (assignments.length > 0) {
    const affected = await database.$executeRaw`
      INSERT INTO "shifts" ("scheduleId", "employeeId", "date", "startMinute", "endMinute", "templateId")
      VALUES ${Prisma.join(assignments)}
      ON CONFLICT ("scheduleId", "employeeId", "date") DO UPDATE
      SET "startMinute" = EXCLUDED."startMinute",
          "endMinute" = EXCLUDED."endMinute",
          "templateId" = EXCLUDED."templateId"
      WHERE ("shifts"."startMinute", "shifts"."endMinute", "shifts"."templateId")
            IS DISTINCT FROM (EXCLUDED."startMinute", EXCLUDED."endMinute", EXCLUDED."templateId")
    `
    changed = changed || affected > 0
  }

  return changed
}
