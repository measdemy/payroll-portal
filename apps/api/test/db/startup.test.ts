import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { expect, inject, it } from 'vitest'

async function findFreePort(): Promise<number> {
  const server = createServer()
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  await new Promise((resolve) => server.close(resolve))
  if (address === null || typeof address === 'string') throw new Error('No port')
  return address.port
}

/** Starts the real server, then stops it as soon as it listens or exits. */
async function startServer(databaseUrl: string) {
  const port = await findFreePort()
  const server = spawn(process.execPath, ['--conditions=development', 'src/server.ts'], {
    cwd: join(import.meta.dirname, '../..'),
    env: { DATABASE_URL: databaseUrl, PORT: String(port) },
  })
  let output = ''
  const exited = new Promise<number | null>((resolve) => server.on('close', resolve))
  const listening = new Promise<'listening'>((resolve) => {
    const read = (chunk: Buffer) => {
      output += chunk.toString()
      if (output.includes('Server listening')) resolve('listening')
    }
    server.stdout.on('data', read)
    server.stderr.on('data', read)
  })
  const result = await Promise.race([listening, exited])
  server.kill()
  await exited
  return { result, output }
}

it('the API starts as the app user', async () => {
  expect((await startServer(inject('appUrl'))).result).toBe('listening')
})

it('the API refuses to start as the migration user, and does not print the password', async () => {
  const { result, output } = await startServer(inject('ownerUrl'))
  expect(result).toBe(1)
  expect(output).toContain('DATABASE_URL must use the app user')
  expect(output).not.toContain(new URL(inject('ownerUrl')).password)
})
