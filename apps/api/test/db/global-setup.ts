import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { runner } from 'node-pg-migrate'
import { Client } from 'pg'
import type { TestProject } from 'vitest/node'
import { z } from 'zod'

declare module 'vitest' {
  interface ProvidedContext {
    ownerUrl: string
    appUrl: string
  }
}

const testDatabaseUrl = z.url().refine((url) => new URL(url).pathname.endsWith('_test'), {
  message: 'must name a database ending in _test, because its data is deleted',
})
const envSchema = z.object({
  TEST_MIGRATION_DATABASE_URL: testDatabaseUrl,
  TEST_DATABASE_URL: testDatabaseUrl,
})

/** Empties the test database, then builds it with the real migrations. */
export default async function setUpTestDatabase(project: TestProject): Promise<void> {
  const envFile = join(import.meta.dirname, '../../../../.env')
  if (existsSync(envFile)) process.loadEnvFile(envFile)
  const env = envSchema.parse(process.env)

  const owner = new Client({ connectionString: env.TEST_MIGRATION_DATABASE_URL })
  await owner.connect()
  await owner.query(`
    SET client_min_messages = warning;
    DROP SCHEMA IF EXISTS mock_bank CASCADE;
    DROP SCHEMA public CASCADE;
    CREATE SCHEMA public;
  `)
  await owner.end()

  await runner({
    databaseUrl: env.TEST_MIGRATION_DATABASE_URL,
    dir: join(import.meta.dirname, '../../migrations'),
    direction: 'up',
    migrationsTable: 'pgmigrations',
    log: () => undefined,
  })

  project.provide('ownerUrl', env.TEST_MIGRATION_DATABASE_URL)
  project.provide('appUrl', env.TEST_DATABASE_URL)
}
