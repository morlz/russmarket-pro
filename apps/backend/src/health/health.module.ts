import { Module } from '@nestjs/common'
import { PrismaModule } from '../prisma/prisma.module.js'
import { HealthController } from './health.controller.js'
import { HealthResolver } from './health.resolver.js'
import { HealthService } from './health.service.js'

export const healthResolvers = [HealthResolver]

@Module({
  imports: [PrismaModule],
  providers: [HealthService, ...healthResolvers],
  controllers: [HealthController]
})
export class HealthModule {}
