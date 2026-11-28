import { Injectable } from '@nestjs/common'
import type { OnModuleDestroy } from '@nestjs/common'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from './generated/client.js'

export function postgresConnectionOptions() {
  const connectionString = process.env['DATABASE_URL']
  if (!connectionString) {
    throw new Error('DATABASE_URL is required. Run pnpm env:setup for local development.')
  }

  return { connectionString, connectionTimeoutMillis: 2_000, query_timeout: 2_000 }
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    super({ adapter: new PrismaPg(postgresConnectionOptions()) })
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect()
  }
}
