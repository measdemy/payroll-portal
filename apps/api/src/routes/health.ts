import type { HealthResponse } from '@payroll/core'
import type { FastifyInstance } from 'fastify'

export function healthRoutes(app: FastifyInstance): void {
  app.get('/api/health', (_request, reply): HealthResponse => {
    reply.header('cache-control', 'no-store')
    return { status: 'ok' }
  })
}
