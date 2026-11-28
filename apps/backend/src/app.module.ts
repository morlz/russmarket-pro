import { ApolloDriver } from '@nestjs/apollo'
import type { ApolloDriverConfig } from '@nestjs/apollo'
import { Module } from '@nestjs/common'
import { GraphQLModule } from '@nestjs/graphql'
import { HealthModule } from './health/health.module.js'
import { ScheduleModule } from './schedule/schedule.module.js'

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      path: '/graphql',
      autoSchemaFile: true,
      sortSchema: true,
      subscriptions: { 'graphql-ws': true },
      graphiql: false,
      introspection: process.env['NODE_ENV'] !== 'production'
    }),
    HealthModule,
    ScheduleModule
  ]
})
export class AppModule {}
