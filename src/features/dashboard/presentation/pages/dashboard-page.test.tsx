import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { DashboardSummary } from '@/features/dashboard/domain/dashboard'
import { DashboardPage } from '@/features/dashboard/presentation/pages/dashboard-page'
import { I18nProvider } from '@/shared/i18n'

function summary(overdue: DashboardSummary['overdueReceivables']): DashboardSummary {
  return {
    kpis: { drafts: 1, sent: 0, expiring: 0, openOrders: 0 },
    expiringQuotes: [],
    openOrders: [],
    amounts: {
      sentQuotes: { MXN: '0.00', USD: '0.00' },
      pendingDelivery: { MXN: '0.00', USD: '0.00' },
      receivable: { MXN: '50128.36', USD: '120.50' },
    },
    closingRate: { month: '2026-12', accepted: 0, rejected: 0, expired: 0 },
    recentActivity: [],
    overdueReceivables: overdue,
  }
}

function renderPage(value: DashboardSummary, rate: string | null = '17.95') {
  window.localStorage.setItem('aj-locale', 'es')
  return render(
    <I18nProvider>
      <MemoryRouter>
        <DashboardPage
          repository={{ summary: vi.fn().mockResolvedValue(value) }}
          rateLoader={() => (rate ? Promise.resolve({ rate }) : Promise.reject(new Error('down')))}
        />
      </MemoryRouter>
    </I18nProvider>,
  )
}

describe('DashboardPage receivable amounts', () => {
  it('shows Por cobrar per currency and the overdue line without a rate', async () => {
    renderPage(summary({ count: 2, amounts: { MXN: '17021.73', USD: '0.00' } }), null)
    const label = await screen.findByText('Por cobrar')
    expect(label.closest('a')?.getAttribute('href')).toBe('/app/cuentas-por-cobrar')
    expect(screen.getByText('50,128.36')).toBeTruthy()
    expect(screen.getByText('120.50')).toBeTruthy()
    const overdue = screen.getByText('2 vencidas · 17,021.73 MXN')
    expect(overdue.getAttribute('href')).toBe('/app/cuentas-por-cobrar?estado=overdue')
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(screen.queryByText(/TC /)).toBeNull()
  })

  it('hides the overdue line when nothing is overdue', async () => {
    renderPage(summary({ count: 0, amounts: { MXN: '0.00', USD: '0.00' } }))
    await screen.findByText('Por cobrar')
    expect(screen.queryByText(/vencida/)).toBeNull()
  })

  it('shows the same combined total in MXN and USD with the rate', async () => {
    renderPage(summary({ count: 2, amounts: { MXN: '17021.73', USD: '0.00' } }))
    expect(await screen.findByText('52,291.34')).toBeTruthy()
    expect(screen.getByText('2,913.17')).toBeTruthy()
    expect(screen.getByText('TC 17.95')).toBeTruthy()
    expect(screen.getByText('2 vencidas · 17,021.73 MXN · 948.29 USD')).toBeTruthy()
    expect(screen.queryByText(/Equivalente/)).toBeNull()
  })
})
