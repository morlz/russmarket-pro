import { Query, Resolver } from '@nestjs/graphql'
import { HealthService } from './health.service.js'

@Resolver()
export class HealthResolver {
  constructor(private readonly health: HealthService) {}

  @Query(() => Boolean)
  workspaceReady(): Promise<boolean> {
    return this.health.isReady()
  }
}
