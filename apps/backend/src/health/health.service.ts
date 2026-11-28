import { Injectable } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service.js'
import { defaultScheduleId } from '../schedule/schedule-workspace.js'

@Injectable()
export class HealthService {
  constructor(private readonly prisma: PrismaService) {}

  async isReady(): Promise<boolean> {
    try {
      const [workspace] = await this.prisma.$transaction([
        this.prisma.schedule.findUnique({ where: { id: defaultScheduleId } }),
        this.prisma.employee.findFirst(),
        this.prisma.shiftTemplate.findFirst(),
        this.prisma.shift.findFirst({ where: { scheduleId: defaultScheduleId } })
      ])
      return workspace !== null
    } catch {
      return false
    }
  }
}
