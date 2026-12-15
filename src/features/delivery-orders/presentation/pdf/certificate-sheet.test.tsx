import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { buildCertificateDocument } from '@/features/delivery-orders/presentation/pdf/certificate-document'
import { CertificateSheet } from '@/features/delivery-orders/presentation/pdf/certificate-sheet'

function documentWith(vatIncluded: boolean) {
  return buildCertificateDocument({
    locale: 'es',
    folio: 'MB_00006',
    deliveryDate: '2026-12-15',
    companyName: 'Acme',
    orderedBy: 'Compras',
    purchaseOrder: '9005241',
    deliverTo: 'Planta',
    notes: '',
    relatedDeliveries: '',
    currency: 'MXN',
    includeVat: true,
    vatRate: '0.1600',
    vatIncluded,
    lines: [{ description: 'Pieza', quantity: '1', unitPrice: '116' }],
    signedByName: 'Ana',
    signedByEmail: 'ana@example.com',
    signedAt: null,
  })
}

describe('CertificateSheet totals', () => {
  it('shows only Total, without adding VAT, for IVA incluido', () => {
    const document = documentWith(true)
    expect(document.onlyTotal).toBe(true)
    render(<CertificateSheet document={document} />)
    expect(screen.queryByText('Sub-Total')).toBeNull()
    expect(screen.getAllByText(/116\.00/).length).toBeGreaterThan(0)
    expect(screen.queryByText(/134\.56/)).toBeNull()
  })

  it('keeps Subtotal, IVA and Total when VAT is added on top', () => {
    const document = documentWith(false)
    expect(document.onlyTotal).toBe(false)
    render(<CertificateSheet document={document} />)
    expect(screen.getByText('Sub-Total')).toBeTruthy()
    expect(screen.getByText(/134\.56/)).toBeTruthy()
  })
})
