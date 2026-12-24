import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { buildApp } from './app.ts'
import { loadConfig } from './config.ts'
import { createPool } from './db/pool.ts'
import { requireAppUser } from './db/require-app-user.ts'

const webRoot = join(import.meta.dirname, '../../web/dist')

const config = loadConfig(process.env)
const isProduction = config.NODE_ENV === 'production'
if (isProduction && !existsSync(join(webRoot, 'index.html'))) {
  throw new Error('The web app is not built. Run "pnpm build" first.')
}

const pool = createPool(config.DATABASE_URL)
await requireAppUser(pool)

const app = await buildApp({ LOG_LEVEL: config.LOG_LEVEL, ...(isProduction && { webRoot }) })
// Without a listener, a lost idle connection would stop the whole server.
pool.on('error', (error) => app.log.error(error, 'Lost a database connection'))
app.addHook('onClose', () => pool.end())

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => void app.close())
}

await app.listen({ host: config.HOST, port: config.PORT })
