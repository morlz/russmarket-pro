type ScheduleErrorCode = 'BAD_USER_INPUT' | 'SCHEDULE_CONFLICT'

export class ScheduleError extends Error {
  constructor(
    readonly code: ScheduleErrorCode,
    message: string
  ) {
    super(message)
  }
}

export function invalidScheduleInput(message: string): ScheduleError {
  return new ScheduleError('BAD_USER_INPUT', message)
}

export function scheduleConflict(): ScheduleError {
  return new ScheduleError('SCHEDULE_CONFLICT', 'The schedule changed. Load the latest revision before continuing.')
}
