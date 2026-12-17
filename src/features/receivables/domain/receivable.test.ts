import { describe, expect, it } from 'vitest'
import {
  exceedsTotal,
  filterReceivables,
  groupByClient,
  isPaymentAmount,
  monthIndex,
  sortReceivables,
  subtractMoney,
  sumMoney,
  type Receivable,
} from '@/features/receivables/domain/receivable'

function receivable(overrides: Partial<Receivable>): Receivable {
  return {
    orderId: 'o1',
    orderNumber: '4500987',
    client: { id: 'c1', legalName: 'Industrias Metálicas del Bajío', tradeName: null },
    currency: 'MXN',
    total: '100.00',
    paidAmount: '0.00',
    balance: '100.00',
    invoiceMonth: '2026-10',
    paymentTermsDays: 60,
    estimatedPaymentMonth: '2026-12',
    invoiceNumber: null,
    paymentComplement: null,
    isPaid: false,
    paidSource: null,
    overdue: false,
    createdAt: '2026-10-01T10:00:00.000Z',
    version: 'AAAAAAAAAAE=',
    ...overrides,
  }
}

describe('receivables', () => {
  const items = [
    receivable({ orderId: 'b', orderNumber: 'OC-2', createdAt: '2026-11-01T00:00:00.000Z', isPaid: true, balance: '0.00' }),
    receivable({ orderId: 'a', orderNumber: 'OC-1', createdAt: '2026-09-01T00:00:00.000Z', overdue: true }),
    receivable({
      orderId: 'c',
      orderNumber: '9005241',
      currency: 'USD',
      balance: '25.50',
      client: { id: 'c2', legalName: 'Tecnologías del Pacífico', tradeName: null },
      createdAt: '2026-12-01T00:00:00.000Z',
    }),
  ]

  it('sorts oldest first', () => {
    expect(sortReceivables(items).map((item) => item.orderId)).toEqual(['a', 'b', 'c'])
  })

  it('filters by status and purchase order', () => {
    expect(filterReceivables(items, 'paid', '').map((item) => item.orderId)).toEqual(['b'])
    expect(filterReceivables(items, 'pending', '').map((item) => item.orderId)).toEqual(['a', 'c'])
    expect(filterReceivables(items, 'overdue', '').map((item) => item.orderId)).toEqual(['a'])
    expect(filterReceivables(items, 'all', 'oc-').map((item) => item.orderId)).toEqual(['b', 'a'])
  })

  it('groups by client with a balance per currency', () => {
    const mixed = [...items, receivable({ orderId: 'd', currency: 'USD', balance: '10.00' })]
    const groups = groupByClient(mixed)
    expect(groups).toHaveLength(2)
    expect(groups[0]?.owed).toEqual([
      { currency: 'MXN', amount: '100.00' },
      { currency: 'USD', amount: '10.00' },
    ])
    expect(groups[1]?.owed).toEqual([{ currency: 'USD', amount: '25.50' }])
  })

  it('adds and validates payments with 2 decimals', () => {
    expect(sumMoney(['15000', '10000.5'])).toBe('25000.50')
    expect(subtractMoney('64380.00', '25000.50')).toBe('39379.50')
    expect(isPaymentAmount('100.25')).toBe(true)
    expect(isPaymentAmount('0')).toBe(false)
    expect(isPaymentAmount('1.234')).toBe(false)
    expect(exceedsTotal('100.00', ['60', '40'])).toBe(false)
    expect(exceedsTotal('100.00', ['60', '40.01'])).toBe(true)
    expect(monthIndex('2026-12')).toBe(2026 * 12 + 11)
  })
})
