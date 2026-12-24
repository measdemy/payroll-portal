import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { buildApp } from './app.ts'
import { loadConfig } from './config.ts'

const webRoot = join(import.meta.dirname, '../../web/dist')

const config = loadConfig(process.env)
const isProduction = config.NODE_ENV === 'production'
if (isProduction && !existsSync(join(webRoot, 'index.html'))) {
  throw new Error('The web app is not built. Run "pnpm build" first.')
}

const app = await buildApp({ LOG_LEVEL: config.LOG_LEVEL, ...(isProduction && { webRoot }) })

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => void app.close())
}

await app.listen({ host: config.HOST, port: config.PORT })
