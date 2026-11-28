import { Field, ID, InputType, Int, registerEnumType } from '@nestjs/graphql'
import { ShiftChangeAction } from '../schedule-input.js'

registerEnumType(ShiftChangeAction, { name: 'ShiftChangeAction' })

@InputType()
export class ShiftChangeInput {
  @Field(() => ShiftChangeAction)
  action!: ShiftChangeAction

  @Field(() => ID)
  employeeId!: string

  @Field(() => String)
  date!: string

  @Field(() => ID, { nullable: true })
  templateId?: string | null

  @Field(() => Int, { nullable: true })
  startMinute?: number | null

  @Field(() => Int, { nullable: true })
  endMinute?: number | null
}

@InputType()
export class SaveScheduleInput {
  @Field(() => Int)
  expectedRevision!: number

  @Field(() => [ShiftChangeInput])
  changes!: ShiftChangeInput[]
}

@InputType()
export class PublishScheduleInput {
  @Field(() => Int)
  expectedRevision!: number
}
