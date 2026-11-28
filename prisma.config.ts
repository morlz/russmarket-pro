import { existsSync } from 'node:fs'
import process, { loadEnvFile } from 'node:process'
import { defineConfig } from 'prisma/config'

const envFile = new URL('.env', import.meta.url)

if (existsSync(envFile)) {
  loadEnvFile(envFile)
}

export default defineConfig({
  schema: 'apps/backend/prisma/schema.prisma',
  migrations: {
    path: 'apps/backend/prisma/migrations'
  },
  datasource: {
    url: process.env['DATABASE_URL'] ?? ''
  }
})
