import { Module } from '@nestjs/common'
import { PrismaModule } from '../prisma/prisma.module.js'
import { ScheduleChangesService } from './schedule-changes.service.js'
import { ScheduleResolver } from './schedule.resolver.js'
import { ScheduleService } from './schedule.service.js'

export const scheduleResolvers = [ScheduleResolver]

@Module({
  imports: [PrismaModule],
  providers: [ScheduleService, ScheduleChangesService, ...scheduleResolvers]
})
export class ScheduleModule {}
