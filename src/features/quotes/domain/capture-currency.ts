import type { Currency } from '@/features/clients/domain/client'
import { EXACT_SCALE, mulExact, parseExact } from '@/features/quotes/domain/money'

const EXACT_UNIT = 10n ** BigInt(EXACT_SCALE)

/**
 * Captured amount in the quote currency with the sell rate (MXN per USD).
 * Same currency: unchanged. MXN quote with USD capture: × rate. USD quote with
 * MXN capture: ÷ rate. Null while the quote currency or the rate is missing. Nothing is rounded.
 */
export function convertCaptured(
  value: bigint,
  quoteCurrency: string,
  captureCurrency: string,
  sellRate: string,
): bigint | null {
  if (quoteCurrency !== 'MXN' && quoteCurrency !== 'USD') return null
  if (quoteCurrency === captureCurrency) return value
  const rate = parseExact(sellRate)
  if (rate == null || rate <= 0n) return null
  return quoteCurrency === 'MXN' ? mulExact(value, rate) : (value * EXACT_UNIT) / rate
}

/** The sell rate is fixed at 1 only when a USD quote is also captured in USD. */
export function sellRateLocked(quoteCurrency: string, captureCurrency: string): boolean {
  return quoteCurrency === 'USD' && captureCurrency !== 'MXN'
}

export function isCaptureCurrency(value: string): value is Currency {
  return value === 'MXN' || value === 'USD'
}
