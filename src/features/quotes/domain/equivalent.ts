import type { Currency } from '@/features/clients/domain/client'
import { EXACT_SCALE, mulExact, parseExact, roundExactToMoney } from '@/features/quotes/domain/money'

const EXACT_UNIT = 10n ** BigInt(EXACT_SCALE)

/**
 * The same combined total in both currencies: MXN + USD × rate and
 * USD + MXN ÷ rate, rounded to 2 decimals. Null when the rate or an amount is
 * not a number. Display only; nothing stored depends on it.
 */
export function combinedAmounts(amounts: Record<Currency, string>, rate: string | null): Record<Currency, string> | null {
  if (!rate) return null
  const mxn = parseExact(amounts.MXN)
  const usd = parseExact(amounts.USD)
  const exactRate = parseExact(rate)
  if (mxn == null || usd == null || exactRate == null || exactRate <= 0n) return null
  return {
    MXN: roundExactToMoney(mxn + mulExact(usd, exactRate)),
    USD: roundExactToMoney(usd + (mxn * EXACT_UNIT) / exactRate),
  }
}
