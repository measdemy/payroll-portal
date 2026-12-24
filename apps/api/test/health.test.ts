import { healthResponseSchema } from '@payroll/core'
import { expect, it } from 'vitest'
import { buildApp } from '../src/app.ts'

it('GET /api/health reports that the server is up, without a session', async () => {
  const app = await buildApp({ LOG_LEVEL: 'silent' })
  const response = await app.inject('/api/health')
  expect(response.statusCode).toBe(200)
  expect(response.headers['cache-control']).toBe('no-store')
  expect(healthResponseSchema.parse(response.json())).toEqual({ status: 'ok' })
})

it('returns a stable code for an unknown API path', async () => {
  const app = await buildApp({ LOG_LEVEL: 'silent' })
  const response = await app.inject('/api/nothing-here')
  expect(response.statusCode).toBe(404)
  expect(response.json()).toEqual({ code: 'NOT_FOUND' })
})
