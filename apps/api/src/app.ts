import Fastify, { type FastifyInstance } from 'fastify'
import type { Config } from './config.ts'
import { healthRoutes } from './routes/health.ts'
import { addSecurityHeaders, serveWebApp } from './web.ts'

type AppOptions = Pick<Config, 'LOG_LEVEL'> & {
  /** Folder with the built Vue app. Left out in development, where Vite serves it. */
  webRoot?: string
}

export async function buildApp({ LOG_LEVEL, webRoot }: AppOptions): Promise<FastifyInstance> {
  const app = Fastify({ logger: { level: LOG_LEVEL } })

  await addSecurityHeaders(app)
  if (webRoot !== undefined) await serveWebApp(app, webRoot)

  app.setNotFoundHandler((request, reply) => {
    // Paths such as /batches exist only in the Vue router, so a page load gets index.html.
    const isPageLoad =
      request.method === 'GET' &&
      !/^\/(api|assets)(\/|\?|$)/.test(request.url) &&
      (request.headers.accept ?? '').includes('text/html')
    if (webRoot !== undefined && isPageLoad) return reply.sendFile('index.html')
    return reply.code(404).send({ code: 'NOT_FOUND' })
  })

  healthRoutes(app)
  return app
}
