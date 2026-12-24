import { expect, it } from 'vitest'
import { loadConfig } from '../src/config.ts'

it('uses safe defaults', () => {
  expect(loadConfig({})).toEqual({
    NODE_ENV: 'development',
    HOST: '127.0.0.1',
    PORT: 3000,
    LOG_LEVEL: 'info',
  })
})

it('names a bad setting but never prints its value', () => {
  expect(() => loadConfig({ PORT: 'my-secret' })).toThrow(/^Invalid environment settings: PORT$/)
})
