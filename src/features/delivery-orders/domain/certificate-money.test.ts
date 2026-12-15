import { describe, expect, it } from 'vitest'
import { priceCertificate, sumQuantities } from '@/features/delivery-orders/domain/certificate-money'

describe('priceCertificate', () => {
  it('rounds each line for display and the exact sum for the subtotal', () => {
    const priced = priceCertificate(
      [
        { quantity: '1', unitPrice: '1.2345' },
        { quantity: '1', unitPrice: '1.2345' },
      ],
      false,
      '0.1600',
    )

    expect(priced.lineTotals).toEqual(['1.23', '1.23'])
    expect(priced.subtotal).toBe('2.47')
    expect(priced.vatAmount).toBe('0.00')
    expect(priced.total).toBe('2.47')
  })

  it('applies the order VAT rate to the exact sum, not to the rounded lines', () => {
    const priced = priceCertificate(
      [
        { quantity: '1', unitPrice: '1.2345' },
        { quantity: '1', unitPrice: '1.2345' },
      ],
      true,
      '0.1600',
    )

    expect(priced.subtotal).toBe('2.47')
    expect(priced.vatAmount).toBe('0.40')
    expect(priced.total).toBe('2.87')
  })

  it('leaves totals empty while a line is still being typed', () => {
    const priced = priceCertificate([{ quantity: '25', unitPrice: '' }], true, '0.1600')

    expect(priced.lineTotals).toEqual([null])
    expect(priced.subtotal).toBeNull()
    expect(priced.total).toBeNull()
  })
})

describe('sumQuantities', () => {
  it('adds quantities without padding extra zeros', () => {
    expect(sumQuantities(['25', '10.5', '1.2500'])).toBe('36.75')
  })
})
