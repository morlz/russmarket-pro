import { Catch } from '@nestjs/common'
import type { GqlExceptionFilter } from '@nestjs/graphql'
import { GraphQLError } from 'graphql'
import { ScheduleError } from './schedule-error.js'

@Catch(ScheduleError)
export class ScheduleErrorFilter implements GqlExceptionFilter<ScheduleError, GraphQLError> {
  catch(error: ScheduleError): GraphQLError {
    return new GraphQLError(error.message, { extensions: { code: error.code } })
  }
}
