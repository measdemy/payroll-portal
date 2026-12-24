import { expect, it } from 'vitest'
import { loadConfig } from '../src/config.ts'

const DATABASE_URL = 'postgresql://app:my-secret@127.0.0.1:5432/payroll'

it('uses safe defaults', () => {
  expect(loadConfig({ DATABASE_URL })).toEqual({
    DATABASE_URL,
    NODE_ENV: 'development',
    HOST: '127.0.0.1',
    PORT: 3000,
    LOG_LEVEL: 'info',
  })
})

it('names a bad setting but never prints its value', () => {
  expect(() => loadConfig({ DATABASE_URL, PORT: 'my-secret' })).toThrow(
    /^Invalid environment settings: PORT$/,
  )
})

it.each([undefined, '', 'mysql://app:my-secret@127.0.0.1/payroll'])(
  'refuses a missing or wrong database URL without printing it',
  (url) => {
    expect(() => loadConfig({ DATABASE_URL: url })).toThrow(
      /^Invalid environment settings: DATABASE_URL$/,
    )
  },
)
