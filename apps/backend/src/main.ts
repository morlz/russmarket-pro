import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module.js'

const port = Number(process.env['BACKEND_PORT'] ?? 3000)

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('BACKEND_PORT must be an integer from 1 to 65535')
}

const app = await NestFactory.create(AppModule)

app.enableShutdownHooks()
await app.listen(port, process.env['BACKEND_HOST'] ?? '127.0.0.1')
