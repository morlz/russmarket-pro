import { Controller, Get, ServiceUnavailableException } from '@nestjs/common'
import { HealthService } from './health.service.js'

@Controller('healthz')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  async readiness(): Promise<{ ready: true }> {
    if (!(await this.health.isReady())) {
      throw new ServiceUnavailableException('Scheduling workspace is unavailable')
    }

    return { ready: true }
  }
}
