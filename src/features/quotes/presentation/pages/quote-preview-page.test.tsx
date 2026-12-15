import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '@/features/auth/presentation/auth-context'
import type { QuotePreview } from '@/features/quotes/domain/preview'
import type { QuoteDetail } from '@/features/quotes/domain/quote'
import { QuotePreviewPage } from '@/features/quotes/presentation/pages/quote-preview-page'
import { I18nProvider } from '@/shared/i18n'

const repo = vi.hoisted(() => ({
  get: vi.fn(),
  getPreview: vi.fn(),
  savePreview: vi.fn(),
  getPcbImage: vi.fn(),
  getLineImage: vi.fn(),
  getAssemblyImage: vi.fn(),
}))

vi.mock('@/features/quotes/presentation/use-quote-repository', () => ({
  useQuoteRepository: () => repo,
}))
vi.mock('@/features/clients/presentation/use-client-repository', () => ({
  useClientRepository: () => null,
}))

function preview(): QuotePreview {
  return {
    persisted: true,
    locale: 'es',
    issuedOn: '2026-12-15',
    city: 'Zapopan, Jalisco',
    projectName: 'Arnés',
    companyName: 'Acme',
    attentionTo: 'Compras',
    requestedByName: 'Ana',
    requestedByEmail: 'ana@example.com',
    paymentTerms: 'net_30',
    notes: null,
    addVat: false,
    showVatBreakdown: true,
    rows: [
      { position: 1, kind: 'custom', cardId: 'line-1', description: 'Cable', quantity: '2.0000', unitPrice: '10.0000', lineTotal: '20.00' },
      { position: 2, kind: 'shipping', cardId: null, description: 'Envío', quantity: '1.0000', unitPrice: '0.0000', lineTotal: '0.00' },
    ],
    subtotal: '20.00',
    vatAmount: '3.20',
    total: '23.20',
    signedByName: null,
    signedByEmail: null,
    signedAt: null,
    issuer: { legalName: 'AJ', address: 'Zapopan', phone: '1', email: 'a@b.c' },
  }
}

function quote(status: string): QuoteDetail {
  return {
    id: 'q1',
    clientId: 'c1',
    folio: 'PVW_00001',
    type: 'services_material',
    status,
    projectName: 'Arnés',
    currency: 'MXN',
    vatRate: '0.1600',
    client: { id: 'c1', legalName: 'Acme', tradeName: 'Acme', rfc: 'ABC0102031A2' },
    assembly: null,
    lineQuote: { addVat: false, lines: [{ id: 'line-1', position: 1, hasImage: false }] },
  } as unknown as QuoteDetail
}

const auth: AuthContextValue = {
  user: { id: 'u1', email: 'ada@aj-electronic-design.com', name: 'Ada', role: 'admin' },
  role: 'admin',
  status: 'authenticated',
  sessionError: null,
  signIn: async () => ({ success: false, code: 'unknown' }),
  signOut: async () => undefined,
  retry: () => undefined,
}

function renderPage() {
  window.localStorage.setItem('aj-locale', 'es')
  return render(
    <I18nProvider>
      <AuthContext.Provider value={auth}>
        <MemoryRouter initialEntries={['/app/cotizaciones/q1/vista-previa']}>
          <Routes>
            <Route path="/app/cotizaciones/:quoteId/vista-previa" element={<QuotePreviewPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </I18nProvider>,
  )
}

describe('QuotePreviewPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    repo.getPreview.mockResolvedValue(preview())
    repo.savePreview.mockImplementation(async () => ({ ...preview(), rows: [...preview().rows] }))
  })

  it('blocks the PDF while there are unsaved changes and allows it after saving', async () => {
    repo.get.mockResolvedValue(quote('draft'))
    renderPage()
    await screen.findByRole('button', { name: 'Agregar fila' })
    const prices = screen.getAllByLabelText('Costo unitario')
    fireEvent.change(prices[1] as HTMLElement, { target: { value: '150' } })
    fireEvent.click(screen.getByRole('button', { name: 'PDF' }))
    expect(screen.getByText('Guarda la cotización antes de descargar el PDF.')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Guardar cotización' }))
    await waitFor(() => expect(repo.savePreview).toHaveBeenCalledTimes(1))
    await screen.findByText('Cotización guardada')
    fireEvent.click(screen.getByRole('button', { name: 'PDF' }))
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('locks calculator amounts and leaves shipping editable', async () => {
    repo.get.mockResolvedValue(quote('draft'))
    renderPage()
    await screen.findByRole('button', { name: 'Agregar fila' })
    const prices = screen.getAllByLabelText('Costo unitario') as HTMLInputElement[]
    const quantities = screen.getAllByLabelText('Cantidad') as HTMLInputElement[]
    expect(prices[0]?.readOnly).toBe(true)
    expect(quantities[0]?.readOnly).toBe(true)
    expect(prices[1]?.readOnly).toBe(false)
    expect(quantities[1]?.readOnly).toBe(false)
  })

  it('is read-only and downloads directly once the quote is no longer a draft', async () => {
    repo.get.mockResolvedValue(quote('sent'))
    renderPage()
    await screen.findAllByLabelText('Costo unitario')
    expect(screen.queryByRole('button', { name: 'Guardar cotización' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Agregar fila' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Quitar' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'PDF' }))
    expect(screen.getByRole('dialog')).toBeTruthy()
  })
})
