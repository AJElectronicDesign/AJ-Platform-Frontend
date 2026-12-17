import { describe, expect, it } from 'vitest'
import { convertCaptured, sellRateLocked } from '@/features/quotes/domain/capture-currency'
import { formatScaled, parseExact, EXACT_SCALE } from '@/features/quotes/domain/money'

function convert(value: string, quote: string, capture: string, rate: string): string | null {
  const result = convertCaptured(parseExact(value) ?? 0n, quote, capture, rate)
  return result == null ? null : Number(formatScaled(result, EXACT_SCALE)).toFixed(2)
}

describe('capture currency', () => {
  it('converts between the capture and quote currencies', () => {
    expect(convert('10', 'MXN', 'USD', '20')).toBe('200.00')
    expect(convert('100', 'USD', 'MXN', '17.5')).toBe('5.71')
    expect(convert('100', 'MXN', 'MXN', '')).toBe('100.00')
    expect(convert('100', 'MXN', 'USD', '')).toBeNull()
    expect(convert('100', '', 'USD', '20')).toBeNull()
  })

  it('locks the rate only for USD quotes captured in USD', () => {
    expect(sellRateLocked('USD', 'USD')).toBe(true)
    expect(sellRateLocked('USD', 'MXN')).toBe(false)
    expect(sellRateLocked('MXN', 'USD')).toBe(false)
  })
})
