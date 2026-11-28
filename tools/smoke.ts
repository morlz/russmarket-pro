import assert from 'node:assert/strict'
import process from 'node:process'
import { setTimeout } from 'node:timers/promises'

const port = Number(process.argv[2] ?? process.env['WEB_PORT'])

assert(Number.isInteger(port) && port > 0 && port <= 65535, 'Pass a valid port or set WEB_PORT')

const origin = `http://127.0.0.1:${port}`
const health = await waitForReady()
assert.equal(health.status, 200, 'Backend and PostgreSQL must be ready')
assert.deepEqual(await health.json(), { ready: true })

const page = await fetch(origin, { signal: AbortSignal.timeout(5000) })
assert.equal(page.status, 200, 'Frontend must serve the application')
assert.match(await page.text(), /<title>Russmarket Pro<\/title>/)

const graphql = await fetch(`${origin}/graphql`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({
    query: `query Smoke {
      workspaceReady
      schedule(from: "2026-06-01", to: "2026-06-01") {
        templates { kind }
      }
    }`
  }),
  signal: AbortSignal.timeout(5000)
})
assert.equal(graphql.status, 200, 'Frontend origin must proxy GraphQL')
assert.deepEqual(await graphql.json(), {
  data: {
    workspaceReady: true,
    schedule: { templates: [{ kind: 'MORNING' }, { kind: 'DAY' }, { kind: 'EVENING' }] }
  }
})

console.info('Frontend, GraphQL, and the migrated PostgreSQL schedule are responding.')

async function waitForReady(): Promise<Response> {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const response = await fetch(`${origin}/healthz`, { signal: AbortSignal.timeout(2000) }).catch(() => undefined)

    if (response?.ok) {
      return response
    }

    await response?.body?.cancel()
    await setTimeout(1000)
  }

  throw new Error(`The application on ${origin} did not become ready`)
}
