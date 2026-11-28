import type { Prisma } from '../prisma/generated/client.js'

export const scheduleChangeChannel = 'russmarket_schedule_changed'
export const scheduleListenerApplication = 'russmarket-schedule-listener'

export async function notifyScheduleChange(transaction: Prisma.TransactionClient): Promise<void> {
  await transaction.$executeRaw`SELECT pg_notify(${scheduleChangeChannel}, '')`
}
