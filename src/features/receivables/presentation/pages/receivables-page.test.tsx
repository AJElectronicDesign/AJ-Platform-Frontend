import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { Receivable, ReceivableDetail } from '@/features/receivables/domain/receivable'
import type { ReceivableRepository } from '@/features/receivables/domain/receivable-repository'
import { ReceivablesPage } from '@/features/receivables/presentation/pages/receivables-page'
import { I18nProvider } from '@/shared/i18n'

const late: Receivable = {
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

function repository(
  detail: ReceivableDetail = { ...late, payments: [{ id: 'p1', paidAt: '2026-11-12', amount: '15000.00' }] },
): ReceivableRepository & { save: ReturnType<typeof vi.fn> } {
  return {
    list: vi.fn().mockResolvedValue({
      items: [late, paid],
      totals: { total: { MXN: '45200.00', USD: '8450.00' }, owed: { MXN: '30200.00', USD: '0.00' } },
    }),
    get: vi.fn().mockResolvedValue(detail),
    save: vi.fn().mockResolvedValue(detail),
  }
}

function renderPage(repo: ReceivableRepository, url = '/app/cuentas-por-cobrar') {
  window.localStorage.setItem('aj-locale', 'es')
  return render(
    <I18nProvider>
      <MemoryRouter initialEntries={[url]}>
        <ReceivablesPage repository={repo} rateLoader={() => Promise.resolve({ rate: '17.954' })} />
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
})
