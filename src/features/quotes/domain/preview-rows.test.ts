import { describe, expect, it } from 'vitest'
import { previewRowIssues } from '@/features/quotes/domain/preview-rows'
import { repricePreview } from '@/features/quotes/domain/preview-pricing'
import type { QuotePreview } from '@/features/quotes/domain/preview'

function row(partial: Partial<QuotePreview['rows'][number]>): QuotePreview['rows'][number] {
  return {
    position: 1,
    kind: 'custom',
    cardId: null,
    description: 'Envío extra',
    quantity: '1',
    unitPrice: '10.0000',
    lineTotal: '10.00',
    ...partial,
  }
}

describe('previewRowIssues', () => {
  it('requires a description, a quantity above zero and at most 4 price decimals', () => {
    const issues = previewRowIssues([
      row({ description: '  ', quantity: '0', unitPrice: '1.12345' }),
    ])
    expect(issues).toEqual([
      { path: 'rows.0.description', key: 'required' },
      { path: 'rows.0.quantity', key: 'positive' },
      { path: 'rows.0.unitPrice', key: 'maxDecimals4' },
    ])
  })

  it('accepts a custom row and reprices quantity times unit price', () => {
    const preview = {
      persisted: false,
      locale: 'es',
      issuedOn: '2026-12-08',
      city: 'Zapopan',
      projectName: 'Tarjeta',
      companyName: 'AJ',
      attentionTo: 'Compras',
      requestedByName: null,
      requestedByEmail: null,
      paymentTerms: 'net_30',
      notes: null,
      addVat: true,
      showVatBreakdown: false,
      rows: [
        row({ kind: 'assembly', description: 'Ensamble', quantity: '1', unitPrice: '100', lineTotal: '100.00' }),
        row({ description: 'Otro envío', quantity: '2', unitPrice: '10.005', lineTotal: '0.00' }),
      ],
      subtotal: '0.00',
      vatAmount: '0.00',
      total: '0.00',
      signedByName: null,
      signedByEmail: null,
      signedAt: null,
      issuer: { legalName: 'AJ', address: 'Zapopan', phone: '33', email: 'a@b.c' },
    } satisfies QuotePreview

    expect(previewRowIssues(preview.rows)).toEqual([])
    const priced = repricePreview(preview, '0.1600')
    expect(priced?.rows[1]?.lineTotal).toBe('20.01')
    expect(priced?.total).toBe('120.01')
  })
})
