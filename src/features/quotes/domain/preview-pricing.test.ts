import { describe, expect, it } from 'vitest'
import type { QuotePreview } from '@/features/quotes/domain/preview'
import { alignPreviewVat, repricePreview } from '@/features/quotes/domain/preview-pricing'

function preview(rows: QuotePreview['rows'], addVat = false): QuotePreview {
  return {
    persisted: true,
    locale: 'es',
    issuedOn: '2026-12-08',
    city: 'Guadalajara',
    projectName: 'Envíos',
    companyName: 'Grupo Manufacturero del Bajío',
    attentionTo: 'Compras',
    requestedByName: null,
    requestedByEmail: null,
    paymentTerms: 'net_30',
    notes: null,
    addVat,
    showVatBreakdown: !addVat,
    rows,
    subtotal: '0.00',
    vatAmount: '0.00',
    total: '0.00',
    signedByName: null,
    signedByEmail: null,
    signedAt: null,
    issuer: {
      legalName: 'AJ ELECTRONIC DESIGN S.A. DE C.V.',
      address: 'Enrique Díaz de León 157',
      phone: '33 27 33 09 62',
      email: 'contact@aj-electronic-design.com',
    },
  }
}

const shipping = {
  position: 1,
  kind: 'shipping' as const,
  cardId: null,
  description: 'Envío a Guadalajara',
  quantity: '2',
  unitPrice: '50',
  lineTotal: '0.00',
}

describe('repricePreview', () => {
  it('recalculates 50 × 2 as 100 and adds VAT with the quote rate', () => {
    const priced = repricePreview(preview([shipping]), '0.1600')

    expect(priced).not.toBeNull()
    expect(priced?.rows[0]?.lineTotal).toBe('100.00')
    expect(priced?.rows[0]?.quantity).toBe('2.0000')
    expect(priced?.rows[0]?.unitPrice).toBe('50.0000')
    expect(priced?.subtotal).toBe('100.00')
    expect(priced?.vatAmount).toBe('16.00')
    expect(priced?.total).toBe('116.00')
    expect(priced?.showVatBreakdown).toBe(true)
  })

  it('rounds only the displayed line, after keeping the exact product', () => {
    const priced = repricePreview(
      preview([
        {
          ...shipping,
          quantity: '1',
          unitPrice: '10.005',
        },
      ]),
      '0.1600',
    )

    expect(priced?.rows[0]?.lineTotal).toBe('10.01')
    expect(priced?.subtotal).toBe('10.01')
    expect(priced?.vatAmount).toBe('1.60')
    expect(priced?.total).toBe('11.61')
  })

  it('sums exact line amounts before rounding the subtotal', () => {
    const priced = repricePreview(
      preview([
        { ...shipping, quantity: '1', unitPrice: '0.004' },
        { ...shipping, position: 2, quantity: '1', unitPrice: '0.004' },
      ]),
      '0.1600',
    )

    expect(priced?.rows.map((row) => row.lineTotal)).toEqual(['0.00', '0.00'])
    expect(priced?.subtotal).toBe('0.01')
    expect(priced?.vatAmount).toBe('0.00')
    expect(priced?.total).toBe('0.01')
  })

  it('recalculates when a line is added or removed', () => {
    const extra = {
      position: 2,
      kind: 'custom' as const,
      cardId: null,
      description: 'Empaque',
      quantity: '1',
      unitPrice: '10',
      lineTotal: '0.00',
    }
    const withBoth = repricePreview(preview([shipping, extra]), '0.1600')

    expect(withBoth?.rows.map((row) => row.lineTotal)).toEqual(['100.00', '10.00'])
    expect(withBoth?.subtotal).toBe('110.00')
    expect(withBoth?.vatAmount).toBe('17.60')
    expect(withBoth?.total).toBe('127.60')

    const removed = repricePreview(preview(withBoth?.rows.slice(0, 1) ?? []), '0.1600')

    expect(removed?.rows).toHaveLength(1)
    expect(removed?.rows[0]?.lineTotal).toBe('100.00')
    expect(removed?.subtotal).toBe('100.00')
    expect(removed?.vatAmount).toBe('16.00')
    expect(removed?.total).toBe('116.00')
  })

  it('does not add VAT again when the prices already include it', () => {
    const priced = repricePreview(preview([shipping], true), '0.1600')

    expect(priced?.rows[0]?.lineTotal).toBe('100.00')
    expect(priced?.vatAmount).toBe('0.00')
    expect(priced?.total).toBe('100.00')
    expect(priced?.showVatBreakdown).toBe(false)
  })

  it('drops subtotal and VAT when the calculator already includes IVA, and keeps them otherwise', () => {
    const broken = preview([shipping], false)
    broken.subtotal = '33.69'
    broken.vatAmount = '5.39'
    broken.total = '39.08'
    const included = alignPreviewVat(broken, true)
    expect(included.addVat).toBe(true)
    expect(included.showVatBreakdown).toBe(false)
    expect(included.vatAmount).toBe('0.00')
    expect(included.total).toBe('33.69')

    const open = preview([shipping], false)
    open.subtotal = '29.04'
    open.vatAmount = '4.65'
    open.total = '33.69'
    expect(alignPreviewVat(open, false)).toBe(open)
  })
})
