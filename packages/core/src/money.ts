import { z } from 'zod'

export const currencySchema = z.enum(['USD', 'KHR'])
export type Currency = z.infer<typeof currencySchema>

/** USD is stored in cents. KHR is stored in whole riel. */
const decimalPlaces: Record<Currency, number> = { USD: 2, KHR: 0 }

export type ParseAmountError = 'INVALID_AMOUNT' | 'TOO_MANY_DECIMALS' | 'NOT_POSITIVE'

export type ParseAmountResult =
  { ok: true; amount: bigint } | { ok: false; error: ParseAmountError }

/**
 * Turns text such as "1250.50" into an integer in the smallest stored unit.
 * It works on digits only, so floating-point rounding can never happen.
 */
export function parseAmount(text: string, currency: Currency): ParseAmountResult {
  const match = /^(-?)([0-9]+)(?:\.([0-9]+))?$/.exec(text.trim())
  if (!match) return { ok: false, error: 'INVALID_AMOUNT' }

  const [, sign, whole = '', fraction = ''] = match
  const places = decimalPlaces[currency]
  if (fraction.length > places) return { ok: false, error: 'TOO_MANY_DECIMALS' }

  const amount = BigInt(whole + fraction.padEnd(places, '0'))
  if (sign === '-' || amount === 0n) return { ok: false, error: 'NOT_POSITIVE' }
  return { ok: true, amount }
}
