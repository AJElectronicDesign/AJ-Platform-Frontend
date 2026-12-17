import { describe, expect, it } from 'vitest'
import {
  exceedsTotal,
  filterReceivables,
  groupByClient,
  isPaymentAmount,
  linkableOrdersFor,
  monthIndex,
  monthOptions,
  sortReceivables,
  subtractMoney,
  sumMoney,
  type Receivable,
} from '@/features/receivables/domain/receivable'
import { parseReceivable } from '@/features/receivables/infrastructure/parse-receivable'

function receivable(overrides: Partial<Receivable>): Receivable {
  return {
    kind: 'order',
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

  it('filters by status and purchase order or manual reference', () => {
    const manual = receivable({
      kind: 'manual',
      orderId: 'm1',
      orderNumber: 'Anticipo reparación',
      createdAt: '2026-12-05T00:00:00.000Z',
    })
    const all = [...items, manual]
    expect(filterReceivables(all, 'paid', '').map((item) => item.orderId)).toEqual(['b'])
    expect(filterReceivables(all, 'pending', '').map((item) => item.orderId)).toEqual(['a', 'c', 'm1'])
    expect(filterReceivables(all, 'overdue', '').map((item) => item.orderId)).toEqual(['a'])
    expect(filterReceivables(all, 'all', 'oc-').map((item) => item.orderId)).toEqual(['b', 'a'])
    expect(filterReceivables(all, 'all', 'anticipo').map((item) => item.orderId)).toEqual(['m1'])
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

  it('finds only unpaid purchase orders of the same client and currency for linking', () => {
    const manual = receivable({ kind: 'manual', orderId: 'm1', orderNumber: 'Anticipo', currency: 'MXN' })
    const eligible = receivable({ kind: 'order', orderId: 'o-ok', orderNumber: 'MB_00002', currency: 'MXN' })
    const paidOrder = receivable({ kind: 'order', orderId: 'o-paid', isPaid: true, currency: 'MXN' })
    const usdOrder = receivable({ kind: 'order', orderId: 'o-usd', currency: 'USD' })
    const otherClient = receivable({
      kind: 'order',
      orderId: 'o-other',
      client: { id: 'c2', legalName: 'Otro', tradeName: null },
      currency: 'MXN',
    })
    const otherManual = receivable({ kind: 'manual', orderId: 'm2', orderNumber: 'Otra', currency: 'MXN' })

    expect(
      linkableOrdersFor([manual, eligible, paidOrder, usdOrder, otherClient, otherManual], manual).map((i) => i.orderId),
    ).toEqual(['o-ok'])
  })

  it('parses kind and generates localized month options', () => {
    const parsed = parseReceivable({ ...receivable({ kind: 'manual', orderNumber: 'Ref' }) })
    expect(parsed.kind).toBe('manual')
    const parsedDefault = parseReceivable({ ...receivable({}), kind: undefined })
    expect(parsedDefault.kind).toBe('order')

    const opts = monthOptions(['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'], new Date(2026, 11, 17))
    expect(opts.some((o) => o.value === '2026-12' && o.label === 'Diciembre 2026')).toBe(true)
  })
})
