import type { Currency } from '@/features/clients/domain/client'
import { mulExact, parseExact, roundExactToMoney } from '@/features/quotes/domain/money'

/**
 * Informative MXN figure: MXN + USD × rate, rounded to 2 decimals. Null when
 * the rate or an amount is not a number. Nothing stored depends on it.
 */
export function equivalentMxn(amounts: Record<Currency, string>, rate: string): string | null {
  const mxn = parseExact(amounts.MXN)
  const usd = parseExact(amounts.USD)
  const exactRate = parseExact(rate)
  if (mxn == null || usd == null || exactRate == null || exactRate <= 0n) return null
  return roundExactToMoney(mxn + mulExact(usd, exactRate))
}

