import Fastify, { type FastifyInstance } from 'fastify'
import type { Config } from './config.ts'
import { healthRoutes } from './routes/health.ts'

export async function buildApp(config: Pick<Config, 'LOG_LEVEL'>): Promise<FastifyInstance> {
  const app = Fastify({ logger: { level: config.LOG_LEVEL } })

  app.setNotFoundHandler((_request, reply) => reply.code(404).send({ code: 'NOT_FOUND' }))

  healthRoutes(app)
  return app
}
