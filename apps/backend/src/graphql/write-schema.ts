import 'reflect-metadata'
import { writeFile } from 'node:fs/promises'
import { NestFactory } from '@nestjs/core'
import { GraphQLSchemaBuilderModule, GraphQLSchemaFactory } from '@nestjs/graphql'
import { lexicographicSortSchema, printSchema } from 'graphql'
import { healthResolvers } from '../health/health.module.js'
import { scheduleResolvers } from '../schedule/schedule.module.js'

const app = await NestFactory.createApplicationContext(GraphQLSchemaBuilderModule)

try {
  const schema = await app.get(GraphQLSchemaFactory).create([...healthResolvers, ...scheduleResolvers])
  const sdl = printSchema(lexicographicSortSchema(schema))

  await writeFile(
    'libs/shared/graphql/schema.graphql',
    `# Generated from the NestJS resolvers. Do not edit.\n\n${sdl}\n`
  )
} finally {
  await app.close()
}
