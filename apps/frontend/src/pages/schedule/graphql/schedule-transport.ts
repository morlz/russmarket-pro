import { CombinedGraphQLErrors } from '@apollo/client'
import { apolloClient } from '../../../graphql/client'
import type { CalendarRange } from '../domain/calendar'
import type { CellChange, Schedule } from '../domain/draft'
import { PublishScheduleDocument } from './__generated__/PublishSchedule.generated'
import { ReadScheduleDocument } from './__generated__/ReadSchedule.generated'
import { SaveScheduleDocument } from './__generated__/SaveSchedule.generated'
import type { SaveScheduleMutationVariables } from './__generated__/SaveSchedule.generated'
import { ScheduleChangesDocument } from './__generated__/ScheduleChanges.generated'

type ShiftChangeInput = SaveScheduleMutationVariables['input']['changes'][number]

export interface SavedRevision {
  revision: number
  publishedAt: string | null
}

type WriteResult = SavedRevision | 'conflict' | null

export interface ScheduleTransport {
  read(range: CalendarRange, signal: AbortSignal): Promise<Schedule | null>
  subscribe(onRevision: (revision: number) => void): () => void
  save(expectedRevision: number, changes: readonly CellChange[]): Promise<WriteResult>
  publish(expectedRevision: number): Promise<WriteResult>
}

function toInput({ address, shift }: CellChange): ShiftChangeInput {
  if (!shift) return { ...address, action: 'CLEAR' }
  if (shift.templateId !== null) return { ...address, action: 'UPSERT', templateId: shift.templateId }

  return { ...address, action: 'UPSERT', startMinute: shift.startMinute, endMinute: shift.endMinute }
}

async function write(
  operation: () => Promise<Pick<Schedule, 'revision' | 'publishedAt'> | null>
): Promise<WriteResult> {
  try {
    const result = await operation()
    return result ? { revision: result.revision, publishedAt: result.publishedAt ?? null } : null
  } catch (error) {
    if (
      CombinedGraphQLErrors.is(error) &&
      error.errors.some(({ extensions }) => extensions?.['code'] === 'SCHEDULE_CONFLICT')
    ) {
      return 'conflict'
    }
    throw error
  }
}

export const scheduleTransport: ScheduleTransport = {
  async read({ from, to }, signal) {
    const { data } = await apolloClient.query({
      query: ReadScheduleDocument,
      variables: { from, to },
      context: { fetchOptions: { signal }, queryDeduplication: false },
      fetchPolicy: 'no-cache'
    })
    return data?.schedule ?? null
  },
  subscribe(onRevision) {
    const subscription = apolloClient.subscribe({ query: ScheduleChangesDocument, fetchPolicy: 'no-cache' }).subscribe({
      next({ data }) {
        if (data) onRevision(data.scheduleChanges.revision)
      },
      error: () => undefined
    })

    return () => {
      subscription.unsubscribe()
    }
  },
  save(expectedRevision, changes) {
    return write(async () => {
      const { data } = await apolloClient.mutate({
        mutation: SaveScheduleDocument,
        variables: { input: { expectedRevision, changes: changes.map(toInput) } },
        fetchPolicy: 'no-cache'
      })
      return data?.saveSchedule ?? null
    })
  },
  publish(expectedRevision) {
    return write(async () => {
      const { data } = await apolloClient.mutate({
        mutation: PublishScheduleDocument,
        variables: { input: { expectedRevision } },
        fetchPolicy: 'no-cache'
      })
      return data?.publishSchedule ?? null
    })
  }
}
