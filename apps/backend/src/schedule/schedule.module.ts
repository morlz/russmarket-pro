import { Module } from '@nestjs/common'
import { PrismaModule } from '../prisma/prisma.module.js'
import { ScheduleResolver } from './schedule.resolver.js'
import { ScheduleService } from './schedule.service.js'

export const scheduleResolvers = [ScheduleResolver]

@Module({
  imports: [PrismaModule],
  providers: [ScheduleService, ...scheduleResolvers]
})
export class ScheduleModule {}
