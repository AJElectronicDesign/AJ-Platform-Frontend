import { describe, expect, it } from 'vitest'
import { serviceIvaFactor, serviceLineAmounts } from '@/features/quotes/domain/service-line'

describe('serviceLineAmounts', () => {
  it('uses IVA 1.16 when VAT is added and 1 when it is not', () => {
    expect(serviceIvaFactor(true)).toBe('1.16')
    expect(serviceIvaFactor(false)).toBe('1')
  })

  it('prices the captured unit by IVA, ISR and AJ, then multiplies by quantity', () => {
    const priced = serviceLineAmounts({
      capturedUnitPrice: '100',
      quantity: '2',
      ivaFactor: '1.16',
      isrFactor: '1.32',
      ajFactor: '1.10',
    })

    expect(priced.finalUnit).toBe('168.43')
    expect(priced.amount).toBe('336.86')
  })

  it('keeps the factor at 1 when VAT is not inside the price', () => {
    const priced = serviceLineAmounts({
      capturedUnitPrice: '100',
      quantity: '2',
      ivaFactor: '1',
      isrFactor: '1.32',
      ajFactor: '1.10',
    })

    expect(priced.finalUnit).toBe('145.20')
    expect(priced.amount).toBe('290.40')
  })

  it('multiplies the unrounded unit price by quantity', () => {
    const priced = serviceLineAmounts({
      capturedUnitPrice: '100.125',
      quantity: '2',
      ivaFactor: '1',
      isrFactor: '1',
      ajFactor: '1',
    })

    expect(priced.finalUnit).toBe('100.13')
    expect(priced.amount).toBe('200.25')
  })
})
