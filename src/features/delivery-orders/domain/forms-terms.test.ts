import { describe, expect, it } from 'vitest'
import { emptyManualOrder, parsePaymentTerms, validateManualOrder } from '@/features/delivery-orders/domain/forms'

const base = {
  ...emptyManualOrder('3f1c2a4e-7b9d-4e6a-8c1f-2d4b6a8e0c11'),
  orderNumber: ' 4500987 ',
  description: 'Tarjeta de control',
  quantity: '5',
  unitPrice: '100.1234',
  startDate: '2026-12-15',
}

describe('manual order', () => {
  it('parses payment terms', () => {
    expect(parsePaymentTerms('')).toBeNull()
    expect(parsePaymentTerms('60')).toBe(60)
    expect(parsePaymentTerms('366')).toBeUndefined()
    expect(parsePaymentTerms('1.5')).toBeUndefined()
  })

  it('requires the client purchase order up to 50 characters', () => {
    expect(validateManualOrder({ ...base, orderNumber: '' }).ok).toBe(false)
    expect(validateManualOrder({ ...base, orderNumber: 'x'.repeat(51) }).ok).toBe(false)
    expect(validateManualOrder({ ...base, orderNumber: 'x'.repeat(50) }).ok).toBe(true)
  })

  it('sends IVA incluido and payment terms', () => {
    const parsed = validateManualOrder({ ...base, vatIncluded: true, paymentTermsDays: '90' })
    expect(parsed.ok && parsed.payload).toMatchObject({ orderNumber: '4500987', vatIncluded: true, paymentTermsDays: 90 })
    const plain = validateManualOrder(base)
    expect(plain.ok && 'vatIncluded' in plain.payload).toBe(false)
    const invalid = validateManualOrder({ ...base, paymentTermsDays: '400' })
    expect(invalid.ok ? [] : invalid.issues).toContainEqual({ path: 'paymentTermsDays', key: 'paymentTerms' })
  })
})
