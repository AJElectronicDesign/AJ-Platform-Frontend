import { describe, expect, it } from 'vitest'
import { combinedAmounts } from '@/features/quotes/domain/equivalent'

describe('combinedAmounts', () => {
  it('expresses the same total in MXN and in USD with 2 decimals', () => {
    expect(combinedAmounts({ MXN: '50128.36', USD: '120.50' }, '17.95')).toEqual({ MXN: '52291.34', USD: '2913.17' })
    expect(combinedAmounts({ MXN: '30200.00', USD: '0.00' }, '17.95')).toEqual({ MXN: '30200.00', USD: '1682.45' })
    expect(combinedAmounts({ MXN: '0.00', USD: '8450.00' }, '17.95')).toEqual({ MXN: '151677.50', USD: '8450.00' })
  })

  it('is null without a valid rate', () => {
    expect(combinedAmounts({ MXN: '1.00', USD: '1.00' }, null)).toBeNull()
    expect(combinedAmounts({ MXN: '1.00', USD: '1.00' }, '')).toBeNull()
    expect(combinedAmounts({ MXN: '1.00', USD: '1.00' }, '0')).toBeNull()
  })
})
