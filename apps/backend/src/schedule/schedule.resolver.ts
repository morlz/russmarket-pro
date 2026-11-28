import { UseFilters } from '@nestjs/common'
import { Args, Mutation, Query, Resolver, Subscription } from '@nestjs/graphql'
import { PublishScheduleInput, SaveScheduleInput } from './inputs/schedule.input.js'
import { ScheduleRevision, ScheduleView } from './models/schedule.model.js'
import type { ScheduleChangeIterator } from './schedule-change-iterator.js'
import { ScheduleChangesService } from './schedule-changes.service.js'
import { ScheduleErrorFilter } from './schedule-error.filter.js'
import { ScheduleService } from './schedule.service.js'

@Resolver()
@UseFilters(ScheduleErrorFilter)
export class ScheduleResolver {
  constructor(
    private readonly scheduleService: ScheduleService,
    private readonly scheduleChangesService: ScheduleChangesService
  ) {}

  @Query(() => ScheduleView)
  schedule(
    @Args('from', { type: () => String }) from: string,
    @Args('to', { type: () => String }) to: string
  ): Promise<ScheduleView> {
    return this.scheduleService.findRange(from, to)
  }

  @Mutation(() => ScheduleRevision)
  saveSchedule(@Args('input') input: SaveScheduleInput): Promise<ScheduleRevision> {
    return this.scheduleService.save(input)
  }

  @Mutation(() => ScheduleRevision)
  publishSchedule(@Args('input') input: PublishScheduleInput): Promise<ScheduleRevision> {
    return this.scheduleService.publish(input.expectedRevision)
  }

  @Subscription(() => ScheduleRevision)
  scheduleChanges(): ScheduleChangeIterator {
    return this.scheduleChangesService.subscribe()
  }
}
