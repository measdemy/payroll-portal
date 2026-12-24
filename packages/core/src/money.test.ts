import { describe, expect, it } from 'vitest'
import { parseAmount } from './money.ts'

describe('parseAmount', () => {
  it.each([
    ['1250.50', 125050n],
    ['1250.5', 125050n],
    ['1250', 125000n],
    ['0.01', 1n],
    [' 12.00 ', 1200n],
  ])('stores USD %s in cents', (text, amount) => {
    expect(parseAmount(text, 'USD')).toEqual({ ok: true, amount })
  })

  it('stores KHR in whole riel', () => {
    expect(parseAmount('9600000', 'KHR')).toEqual({ ok: true, amount: 9600000n })
  })

  it('keeps every digit where a floating-point number would lose some', () => {
    expect(parseAmount('90071992547409.93', 'USD')).toEqual({ ok: true, amount: 9007199254740993n })
  })

  it.each([
    ['12.505', 'USD'],
    ['100.5', 'KHR'],
    ['100.0', 'KHR'],
  ] as const)('refuses %s %s: too many decimals', (text, currency) => {
    expect(parseAmount(text, currency)).toEqual({ ok: false, error: 'TOO_MANY_DECIMALS' })
  })

  it.each(['0', '0.00', '-5', '-0.01'])('refuses %s: not positive', (text) => {
    expect(parseAmount(text, 'USD')).toEqual({ ok: false, error: 'NOT_POSITIVE' })
  })

  it.each(['', ' ', 'abc', '1,250.50', '1e3', '$5', '.5', '5.', '+5', '1 000', '១២'])(
    'refuses "%s": not a plain number',
    (text) => {
      expect(parseAmount(text, 'USD')).toEqual({ ok: false, error: 'INVALID_AMOUNT' })
    },
  )
})
