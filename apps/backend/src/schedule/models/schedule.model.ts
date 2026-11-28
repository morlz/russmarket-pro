import { Field, ID, Int, ObjectType, registerEnumType } from '@nestjs/graphql'
import type { Schedule } from '../../prisma/generated/client.js'
import { ScheduleEmployeeRole, ScheduleTemplateKind } from '../../prisma/generated/enums.js'

registerEnumType(ScheduleEmployeeRole, { name: 'ScheduleEmployeeRole' })
registerEnumType(ScheduleTemplateKind, { name: 'ScheduleTemplateKind' })

@ObjectType()
export class ScheduleEmployee {
  @Field(() => ID)
  id!: string

  @Field(() => String)
  fullName!: string

  @Field(() => ScheduleEmployeeRole)
  role!: ScheduleEmployeeRole

  @Field(() => Int)
  weeklyHours!: number

  @Field(() => String, { nullable: true })
  avatarKey!: string | null
}

@ObjectType()
export class ScheduleShiftTemplate {
  @Field(() => ID)
  id!: string

  @Field(() => ScheduleTemplateKind)
  kind!: ScheduleTemplateKind

  @Field(() => Int)
  startMinute!: number

  @Field(() => Int)
  endMinute!: number
}

@ObjectType()
export class ScheduleShift {
  @Field(() => ID)
  employeeId!: string

  @Field(() => String)
  date!: string

  @Field(() => Int)
  startMinute!: number

  @Field(() => Int)
  endMinute!: number

  @Field(() => ID, { nullable: true })
  templateId!: string | null
}

@ObjectType()
export class ScheduleView {
  @Field(() => ID)
  id!: string

  @Field(() => Int)
  revision!: number

  @Field(() => String, { nullable: true })
  publishedAt!: string | null

  @Field(() => [ScheduleEmployee])
  employees!: ScheduleEmployee[]

  @Field(() => [ScheduleShiftTemplate])
  templates!: ScheduleShiftTemplate[]

  @Field(() => [ScheduleShift])
  shifts!: ScheduleShift[]
}

@ObjectType()
export class ScheduleRevision {
  @Field(() => Int)
  revision!: number

  @Field(() => String, { nullable: true })
  publishedAt!: string | null
}

export type StoredRevision = Pick<Schedule, 'revision' | 'publishedAt'>

export function revisionView(schedule: StoredRevision): ScheduleRevision {
  return Object.assign(new ScheduleRevision(), {
    revision: schedule.revision,
    publishedAt: schedule.publishedAt?.toISOString() ?? null
  })
}
