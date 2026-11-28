import { GraphQLWsLink } from '@apollo/client/link/subscriptions'
import { createClient } from 'graphql-ws'

let pongDeadline: ReturnType<typeof globalThis.setTimeout> | undefined

function clearPongDeadline(): void {
  globalThis.clearTimeout(pongDeadline)
  pongDeadline = undefined
}

const client = createClient({
  url: () => {
    const endpoint = new URL('/graphql', globalThis.location.href)
    endpoint.protocol = endpoint.protocol === 'https:' ? 'wss:' : 'ws:'
    return endpoint.href
  },
  lazy: true,
  connectionAckWaitTimeout: 10_000,
  keepAlive: 20_000,
  retryAttempts: Infinity,
  shouldRetry: () => true,
  retryWait: (attempt) =>
    new Promise<void>((resolve) => {
      const delay = Math.min(1_000 * 2 ** attempt, 30_000) + Math.random() * 250
      globalThis.setTimeout(resolve, delay)
    }),
  on: {
    ping(received) {
      if (received) return
      clearPongDeadline()
      pongDeadline = globalThis.setTimeout(() => {
        client.terminate()
      }, 10_000)
    },
    pong(received) {
      if (received) clearPongDeadline()
    },
    closed: clearPongDeadline,
    error: clearPongDeadline
  }
})

export const subscriptionLink = new GraphQLWsLink(client)
