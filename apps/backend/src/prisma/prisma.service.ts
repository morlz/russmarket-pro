import { Injectable } from '@nestjs/common'
import type { OnModuleDestroy } from '@nestjs/common'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from './generated/client.js'

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    const connectionString = process.env['DATABASE_URL']

    if (!connectionString) {
      throw new Error('DATABASE_URL is required. Run pnpm env:setup for local development.')
    }

    super({ adapter: new PrismaPg({ connectionString, connectionTimeoutMillis: 2_000, query_timeout: 2_000 }) })
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect()
  }
}
