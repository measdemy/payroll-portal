import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { buildApp } from '../src/app.ts'

const webRoot = mkdtempSync(join(tmpdir(), 'payroll-web-'))
const asPage = { accept: 'text/html' }
let app: FastifyInstance

beforeAll(async () => {
  mkdirSync(join(webRoot, 'assets'))
  writeFileSync(join(webRoot, 'index.html'), '<!doctype html><title>Portal</title>')
  writeFileSync(join(webRoot, 'assets/app-abc123.js'), 'export {}')
  app = await buildApp({ LOG_LEVEL: 'silent', webRoot })
})

afterAll(async () => {
  await app.close()
  rmSync(webRoot, { recursive: true })
})

it.each(['/', '/batches', '/batches/42?page=2'])('opens the Vue app at %s', async (url) => {
  const response = await app.inject({ url, headers: asPage })
  expect(response.statusCode).toBe(200)
  expect(response.body).toContain('<title>Portal</title>')
  expect(response.headers['cache-control']).toBe('no-cache')
})

it.each(['/api/nothing-here', '/assets/old-file.js'])(
  'returns 404 for %s, not the Vue app',
  async (url) => {
    const response = await app.inject({ url, headers: asPage })
    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ code: 'NOT_FOUND' })
  },
)

it('caches hashed files for a long time', async () => {
  const response = await app.inject('/assets/app-abc123.js')
  expect(response.headers['cache-control']).toContain('immutable')
})

it('sends a content security policy that blocks inline scripts and framing', async () => {
  const response = await app.inject({ url: '/', headers: asPage })
  const policy = response.headers['content-security-policy']
  expect(policy).toContain("default-src 'self'")
  expect(policy).toContain("frame-ancestors 'none'")
  expect(policy).not.toContain('unsafe')
})
