import { describe, expect, it } from 'vitest'
import {
  certificateProgressNote,
  compactQuantity,
  isWholeQuantity,
  orderLineQuantity,
  subtractQuantity,
} from '@/features/delivery-orders/domain/forms'
import { priceCertificate } from '@/features/delivery-orders/domain/certificate-money'

describe('certificate quantities', () => {
  it('accepts only whole pieces', () => {
    expect(isWholeQuantity('23')).toBe(true)
    expect(isWholeQuantity('23.0000')).toBe(true)
    expect(isWholeQuantity('2.5')).toBe(false)
    expect(isWholeQuantity('0')).toBe(false)
    expect(isWholeQuantity('-1')).toBe(false)
  })

  it('shows quantities without padding zeros', () => {
    expect(compactQuantity('23.0000')).toBe('23')
    expect(compactQuantity('2.5000')).toBe('2.5')
  })

  it('builds the cumulative note from order lines only', () => {
    const lines = [
      { orderItemId: 'a', quantity: '1' },
      { orderItemId: null, quantity: '10' },
    ]
    expect(certificateProgressNote({ ordered: '5.0000', deliveredBefore: '0', lines })).toBe('1/5')
    expect(certificateProgressNote({ ordered: '30', deliveredBefore: '12', lines })).toBe('13/30')
  })

  it('removes this certificate from the delivered total when editing', () => {
    const own = orderLineQuantity([
      { orderItemId: 'a', quantity: '3' },
      { orderItemId: null, quantity: '9' },
    ])
    expect(compactQuantity(subtractQuantity('8', own))).toBe('5')
  })
})

describe('included VAT', () => {
  it('splits the VAT out of prices that already carry it', () => {
    const priced = priceCertificate([{ quantity: '10', unitPrice: '11.6' }], false, '0.1600', true)
    expect(priced).toMatchObject({ subtotal: '100.00', vatAmount: '16.00', total: '116.00' })
  })
})
