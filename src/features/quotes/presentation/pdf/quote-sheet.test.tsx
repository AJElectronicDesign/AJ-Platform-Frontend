import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { QuotePreview } from '@/features/quotes/domain/preview'
import { QuoteSheet } from '@/features/quotes/presentation/pdf/quote-sheet'

function preview(): QuotePreview {
  return {
    persisted: false,
    locale: 'es',
    issuedOn: '2025-05-20',
    city: 'Zapopan, Jalisco',
    projectName: 'GlueGun',
    companyName: 'AJ Electronic Design',
    attentionTo: 'Compras',
    requestedByName: 'Ana',
    requestedByEmail: 'ana@example.com',
    paymentTerms: 'net_30',
    notes: null,
    addVat: true,
    showVatBreakdown: false,
    rows: [
      { position: 1, kind: 'custom', cardId: null, description: 'Linea', quantity: '1', unitPrice: '1', lineTotal: '1.00' },
    ],
    subtotal: '1.00',
    vatAmount: '0.00',
    total: '1.00',
    signedByName: null,
    signedByEmail: null,
    signedAt: null,
    issuer: {
      legalName: 'AJ ELECTRONIC DESIGN S.A DE C.V',
      address: 'Enrique Díaz de León 157, Miguel de la Madrid, Zapopan, Jalisco',
      phone: '33 27 33 09 62',
      email: 'contact@aj-electronic-design.com',
    },
  }
}

function sheet(clientLogoUrl: string | null) {
  return render(
    <QuoteSheet
      preview={preview()}
      folio="MABE_00001"
      currency="MXN"
      cards={[]}
      shippingCompany="Mabe"
      clientLogoUrl={clientLogoUrl}
      pcbUrls={{}}
      onChange={() => undefined}
    />,
  )
}

describe('QuoteSheet client logo', () => {
  it('renders nothing when the client has no logo', () => {
    const { container } = sheet(null)
    expect(container.querySelector('.sheet-client-logo')).toBeNull()
    expect(container.querySelector('.has-logo')).toBeNull()
    expect(screen.getByDisplayValue('GlueGun')).toBeTruthy()
  })

  it('renders the client logo without a placeholder when one exists', () => {
    const { container } = sheet('blob:client-logo')
    const logo = container.querySelector('.sheet-client-logo')
    expect(logo).toBeTruthy()
    expect(logo).toHaveProperty('getAttribute')
    expect(logo?.getAttribute('src')).toBe('blob:client-logo')
    expect(container.querySelector('.has-logo')).toBeTruthy()
  })
})
