import { execFileSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import type { Server } from 'node:net'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { parseEnv } from 'node:util'

const portKeys = ['FRONTEND_PORT', 'BACKEND_PORT', 'POSTGRES_PORT', 'WEB_PORT'] as const
const firstPort = 14_000
const slotCount = 4_000
const root = realpathSync(resolve(import.meta.dirname, '..'))

function portsInOtherWorktrees(): Set<number> {
  const worktrees = execFileSync('git', ['worktree', 'list', '--porcelain', '-z'], { cwd: root, encoding: 'utf8' })
  const reserved = new Set<number>()

  for (const field of worktrees.split('\0')) {
    if (!field.startsWith('worktree ')) {
      continue
    }

    const envPath = join(field.slice('worktree '.length), '.env')

    if (existsSync(envPath)) {
      const env = parseEnv(readFileSync(envPath, 'utf8'))

      for (const key of portKeys) {
        reserved.add(Number(env[key]))
      }
    }
  }

  return reserved
}

async function reservePorts(ports: number[]): Promise<Server[] | null> {
  const servers: Server[] = []

  try {
    for (const port of ports) {
      const server = createServer()

      await new Promise<void>((resolve, reject) => {
        server.once('error', reject)
        server.listen({ host: '127.0.0.1', port, exclusive: true }, () => {
          server.off('error', reject)
          resolve()
        })
      })

      servers.push(server)
    }

    return servers
  } catch (error) {
    for (const server of servers) {
      server.close()
    }

    if (error instanceof Error && 'code' in error && (error.code === 'EADDRINUSE' || error.code === 'EACCES')) {
      return null
    }

    throw error
  }
}

async function setup(dryRun: boolean): Promise<void> {
  const envPath = join(root, '.env')

  if (existsSync(envPath)) {
    console.info('This worktree already has an .env file.')
    return
  }

  const identity = process.platform === 'win32' ? root.toLowerCase() : root
  const hash = createHash('sha256').update(identity).digest()
  const instance = randomBytes(4).toString('hex')
  const composeProject = `russmarket-${hash.toString('hex', 0, 6)}-${instance}`
  const initialSlot = hash.readUInt32BE() % slotCount
  const reserved = portsInOtherWorktrees()

  for (let offset = 0; offset < slotCount; offset += 1) {
    const port = firstPort + ((initialSlot + offset) % slotCount) * portKeys.length
    const ports = { FRONTEND_PORT: port, BACKEND_PORT: port + 1, POSTGRES_PORT: port + 2, WEB_PORT: port + 3 }
    const values = Object.values(ports)

    if (values.some((value) => reserved.has(value))) {
      continue
    }

    const servers = await reservePorts(values)

    if (!servers) {
      continue
    }

    try {
      const currentReservations = portsInOtherWorktrees()

      if (values.some((value) => currentReservations.has(value))) {
        continue
      }

      if (!dryRun) {
        const password = randomBytes(32).toString('hex')
        const environment = {
          COMPOSE_PROJECT_NAME: composeProject,
          ...ports,
          POSTGRES_PASSWORD: password,
          DATABASE_URL: `postgresql://russmarket:${password}@127.0.0.1:${ports.POSTGRES_PORT}/russmarket?schema=public`
        }
        const lines = Object.entries(environment).map(([key, value]) => `${key}=${value}`)

        try {
          await writeFile(envPath, `${lines.join('\n')}\n`, { flag: 'wx', mode: 0o600 })
        } catch (error) {
          if (error instanceof Error && 'code' in error && error.code === 'EEXIST') {
            console.info('This worktree already has an .env file.')
            return
          }

          throw error
        }
      }

      console.info(`Compose project ${composeProject}`)
      console.info(
        `Frontend ${ports.FRONTEND_PORT}, backend ${ports.BACKEND_PORT}, PostgreSQL ${ports.POSTGRES_PORT}, Compose web ${ports.WEB_PORT}`
      )
      return
    } finally {
      for (const server of servers) {
        server.close()
      }
    }
  }

  throw new Error('No free worktree port block was found')
}

await setup(process.argv.includes('--dry-run'))
