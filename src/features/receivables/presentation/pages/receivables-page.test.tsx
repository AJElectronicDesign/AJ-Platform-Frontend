import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { Client } from '@/features/clients/domain/client'
import type { ClientRepository } from '@/features/clients/domain/client-repository'
import type { Receivable, ReceivableDetail } from '@/features/receivables/domain/receivable'
import type { ReceivableRepository } from '@/features/receivables/domain/receivable-repository'
import { ReceivablesPage } from '@/features/receivables/presentation/pages/receivables-page'
import { I18nProvider } from '@/shared/i18n'

const late: Receivable = {
  kind: 'order',
  orderId: 'a',
  orderNumber: 'OC-2026-118',
  client: { id: 'c1', legalName: 'Grupo Constructor Altavista', tradeName: null },
  currency: 'MXN',
  total: '45200.00',
  paidAmount: '15000.00',
  balance: '30200.00',
  invoiceMonth: '2026-09',
  paymentTermsDays: 60,
  estimatedPaymentMonth: '2026-11',
  invoiceNumber: 'aj-140',
  paymentComplement: null,
  isPaid: false,
  paidSource: null,
  overdue: true,
  createdAt: '2026-09-10T10:00:00.000Z',
  version: 'AAAAAAAAAAE=',
}

const paid: Receivable = {
  ...late,
  orderId: 'b',
  orderNumber: '4500987',
  currency: 'USD',
  total: '8450.00',
  paidAmount: '8450.00',
  balance: '0.00',
  isPaid: true,
  paidSource: 'auto',
  overdue: false,
  createdAt: '2026-09-01T10:00:00.000Z',
}

const manualDebt: Receivable = {
  kind: 'manual',
  orderId: 'm1',
  orderNumber: 'Anticipo reparación línea 3',
  client: { id: 'c1', legalName: 'Grupo Constructor Altavista', tradeName: null },
  currency: 'MXN',
  total: '8450.00',
  paidAmount: '3000.00',
  balance: '5450.00',
  invoiceMonth: '2026-11',
  paymentTermsDays: 30,
  estimatedPaymentMonth: '2026-12',
  invoiceNumber: 'A-1042',
  paymentComplement: null,
  isPaid: false,
  paidSource: null,
  overdue: false,
  createdAt: '2026-11-10T10:00:00.000Z',
  version: 'AAAAAAAAAAM=',
}

const sampleClient: Client = {
  id: 'c1',
  rfc: 'GCA0102031A2',
  legalName: 'Grupo Constructor Altavista',
  taxRegime: '601',
  fiscalPostalCode: '45050',
  cfdiUse: 'G03',
  tradeName: 'Altavista',
  email: null,
  phoneCountryCode: null,
  phone: null,
  currency: 'USD',
  paymentTermsDays: 45,
  quotePrefix: 'ALT',
  notes: null,
  address: {
    street: null,
    exteriorNumber: null,
    interiorNumber: null,
    colonia: null,
    city: null,
    state: null,
    country: 'MX',
    postalCode: null,
  },
  hasLogo: false,
  isActive: true,
  createdByUserId: null,
  updatedByUserId: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  version: 'AAAAAAAAAAE=',
}

function mockClients(): ClientRepository {
  return {
    list: vi.fn().mockResolvedValue({ items: [sampleClient], total: 1, page: 1, limit: 200 }),
  } as unknown as ClientRepository
}

function repository(
  detail: ReceivableDetail = { ...late, payments: [{ id: 'p1', paidAt: '2026-11-12', amount: '15000.00' }] },
  items: Receivable[] = [late, paid],
  manualDetail: ReceivableDetail = {
    ...manualDebt,
    payments: [{ id: 'mp1', paidAt: '2026-12-02', amount: '3000.00' }],
  },
): ReceivableRepository & {
  save: ReturnType<typeof vi.fn>
  createManual: ReturnType<typeof vi.fn>
  getManual: ReturnType<typeof vi.fn>
  saveManual: ReturnType<typeof vi.fn>
  linkManual: ReturnType<typeof vi.fn>
} {
  return {
    list: vi.fn().mockResolvedValue({
      items,
      totals: { total: { MXN: '45200.00', USD: '8450.00' }, owed: { MXN: '30200.00', USD: '0.00' } },
    }),
    get: vi.fn().mockResolvedValue(detail),
    save: vi.fn().mockResolvedValue(detail),
    createManual: vi.fn().mockResolvedValue(manualDetail),
    getManual: vi.fn().mockResolvedValue(manualDetail),
    saveManual: vi.fn().mockResolvedValue(manualDetail),
    linkManual: vi.fn().mockResolvedValue(detail),
  }
}

function renderPage(
  repo: ReceivableRepository,
  url = '/app/cuentas-por-cobrar',
  clients: ClientRepository | null = mockClients(),
) {
  window.localStorage.setItem('aj-locale', 'es')
  return render(
    <I18nProvider>
      <MemoryRouter initialEntries={[url]}>
        <ReceivablesPage
          repository={repo}
          clientRepository={clients}
          rateLoader={() => Promise.resolve({ rate: '17.954' })}
        />
      </MemoryRouter>
    </I18nProvider>,
  )
}

describe('ReceivablesPage', () => {
  it('lists oldest first and marks overdue rows', async () => {
    renderPage(repository())
    const rows = await screen.findAllByRole('row')
    expect(rows[1]?.textContent).toContain('4500987')
    expect(rows[2]?.textContent).toContain('OC-2026-118')
    expect(within(rows[2] as HTMLElement).getByText('Vencida')).toBeTruthy()
    expect(screen.getByText('Total que se debe')).toBeTruthy()
    expect(await screen.findByText('196,877.50')).toBeTruthy()
    expect(screen.getByText('10,968.11')).toBeTruthy()
    expect(screen.getByText('30,200.00')).toBeTruthy()
    expect(screen.getByText('1,682.45')).toBeTruthy()
    expect(screen.getAllByText('TC 17.95')).toHaveLength(2)
    expect(screen.queryByText(/Equivalente/)).toBeNull()
    expect(rows[2]?.textContent).toContain('30,200.00 MXN')
  })

  it('filters overdue from the URL', async () => {
    renderPage(repository(), '/app/cuentas-por-cobrar?estado=overdue')
    await screen.findByText('OC-2026-118')
    expect(screen.queryByText('4500987')).toBeNull()
  })

  it('rejects payments above the total', async () => {
    const repo = repository()
    renderPage(repo)
    fireEvent.click(await screen.findByText('OC-2026-118'))
    const add = await screen.findByRole('button', { name: 'Agregar abono' })
    expect((screen.getByLabelText('¿Pagado?') as HTMLInputElement).checked).toBe(false)
    fireEvent.click(add)
    const amounts = screen.getAllByLabelText('Monto')
    fireEvent.change(amounts[amounts.length - 1] as HTMLElement, { target: { value: '40000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('El abono no puede ser mayor al saldo')).toBeTruthy()
    expect(repo.save).not.toHaveBeenCalled()
    fireEvent.change(screen.getAllByLabelText('Monto')[1] as HTMLElement, { target: { value: '30200' } })
    expect((screen.getByLabelText('¿Pagado?') as HTMLInputElement).checked).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(repo.save).toHaveBeenCalledTimes(1))
    expect(repo.save.mock.calls[0]?.[1]).not.toHaveProperty('isPaid')
    expect(repo.save.mock.calls[0]?.[1]).toMatchObject({
      payments: [
        { id: 'p1', paidAt: '2026-11-12', amount: '15000.00' },
        { amount: '30200' },
      ],
    })
  })
  it('clears an automatic mark when an abono is removed and keeps a manual one', async () => {
    const auto: ReceivableDetail = {
      ...late,
      paidAmount: '45200.00',
      balance: '0.00',
      isPaid: true,
      paidSource: 'auto',
      payments: [
        { id: 'p1', paidAt: '2026-11-12', amount: '15000.00' },
        { id: 'p2', paidAt: '2026-11-20', amount: '30200.00' },
      ],
    }
    renderPage(repository(auto))
    fireEvent.click(await screen.findByText('OC-2026-118'))
    const box = (await screen.findByLabelText('¿Pagado?')) as HTMLInputElement
    expect(box.checked).toBe(true)
    fireEvent.click(screen.getAllByRole('button', { name: 'Eliminar abono' })[1] as HTMLElement)
    expect((screen.getByLabelText('¿Pagado?') as HTMLInputElement).checked).toBe(false)
  })

  it('sends a manual mark only when the checkbox is used', async () => {
    const manual: ReceivableDetail = { ...late, isPaid: true, paidSource: 'manual', balance: '0.00', payments: [] }
    const repo = repository(manual)
    renderPage(repo)
    fireEvent.click(await screen.findByText('OC-2026-118'))
    const box = (await screen.findByLabelText('¿Pagado?')) as HTMLInputElement
    expect(box.checked).toBe(true)
    fireEvent.click(box)
    expect((screen.getByLabelText('¿Pagado?') as HTMLInputElement).checked).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(repo.save).toHaveBeenCalledTimes(1))
    expect(repo.save.mock.calls[0]?.[1]).toMatchObject({ isPaid: false })
  })

  it('keeps focus in the field while typing in the panel', async () => {
    renderPage(repository())
    fireEvent.click(await screen.findByText('OC-2026-118'))
    const invoice = (await screen.findByLabelText('Factura')) as HTMLInputElement
    invoice.focus()
    fireEvent.change(invoice, { target: { value: '' } })
    for (const char of 'aj-152') {
      fireEvent.change(invoice, { target: { value: invoice.value + char } })
      expect(document.activeElement).toBe(invoice)
    }
    expect(invoice.value).toBe('aj-152')
  })

  it('creates a manual debt from the modal and preloads client currency and terms', async () => {
    const repo = repository()
    renderPage(repo)
    await screen.findByText('OC-2026-118')

    fireEvent.click(screen.getByRole('button', { name: 'Agregar deuda' }))
    const clientSelect = (await screen.findByLabelText('Cliente')) as HTMLSelectElement
    await waitFor(() => expect(within(clientSelect).getByText('Altavista')).toBeTruthy())

    fireEvent.change(clientSelect, { target: { value: 'c1' } })
    expect((screen.getByLabelText('Moneda') as HTMLSelectElement).value).toBe('USD')
    expect((screen.getByLabelText('Plazo (días)') as HTMLInputElement).value).toBe('45')

    fireEvent.change(screen.getByLabelText('Concepto o referencia'), {
      target: { value: 'Servicio de diseño de PCB' },
    })
    fireEvent.change(screen.getByLabelText('Monto total'), { target: { value: '1280.00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar deuda' }))

    await waitFor(() => expect(repo.createManual).toHaveBeenCalledTimes(1))
    expect(repo.createManual.mock.calls[0]?.[0]).toMatchObject({
      clientId: 'c1',
      reference: 'Servicio de diseño de PCB',
      currency: 'USD',
      total: '1280.00',
      paymentTermsDays: 45,
    })
    expect(await screen.findByText('Deuda guardada')).toBeTruthy()
  })

  it('shows the Manual badge, previews linking a manual debt to an OC and submits linkManual', async () => {
    const repo = repository(undefined, [late, paid, manualDebt])
    renderPage(repo)
    const manualCell = await screen.findByText('Anticipo reparación línea 3')
    expect(within(manualCell.closest('th') as HTMLElement).getByText('Manual')).toBeTruthy()

    fireEvent.click(manualCell)
    await screen.findByText('Ligar a orden de compra')
    // OC late already has invoice aj-140, so preview notes it keeps aj-140
    expect(screen.getByText('Se conserva aj-140')).toBeTruthy()
    expect(screen.getByText('15,000.00 MXN → 18,000.00 MXN')).toBeTruthy()
    expect(screen.getByText('27,200.00 MXN')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Ligar a OC' }))
    await waitFor(() => expect(repo.linkManual).toHaveBeenCalledTimes(1))
    expect(repo.linkManual).toHaveBeenCalledWith('m1', {
      orderId: 'a',
      version: manualDebt.version,
    })
    expect(await screen.findByText('Deuda ligada a OC-2026-118')).toBeTruthy()
  })

  it('disables linking when combined payments exceed the target OC total', async () => {
    const bigManual: ReceivableDetail = {
      ...manualDebt,
      total: '35000.00',
      paidAmount: '35000.00',
      balance: '0.00',
      payments: [{ id: 'mp1', paidAt: '2026-12-02', amount: '35000.00' }],
    }
    const repo = repository(undefined, [late, paid, bigManual], bigManual)
    renderPage(repo)
    fireEvent.click(await screen.findByText('Anticipo reparación línea 3'))
    expect(await screen.findByText('Los abonos superan el total de la orden de compra.')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Ligar a OC' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
