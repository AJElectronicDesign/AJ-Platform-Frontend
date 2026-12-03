import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { emptyAssemblyForm } from '@/features/quotes/domain/assembly'
import { AssemblyCalculator } from '@/features/quotes/presentation/components/assembly-calculator'
import { I18nProvider } from '@/shared/i18n'
import { quotes as es } from '@/shared/i18n/locales/es/quotes'
import { quotes as en } from '@/shared/i18n/locales/en/quotes'

function renderCalculator(locale: 'es' | 'en') {
  window.localStorage.setItem('aj-locale', locale)
  const onChange = vi.fn()
  const assembly = emptyAssemblyForm()
  assembly.quantity = '10'
  assembly.usdSellRate = '20'
  assembly.dhlUsd = '35'

  render(
    <I18nProvider>
      <AssemblyCalculator
        assembly={assembly}
        currency="MXN"
        disabled={false}
        fieldErrors={{}}
        preview={null}
        rate={{ rate: '20.000000', date: '2026-12-02', source: 'frankfurter', cached: false }}
        rateStatus="ready"
        profile={null}
        profileFailed={false}
        buyFollowsSell
        onChange={onChange}
        onCurrency={vi.fn()}
        onBuyEdited={vi.fn()}
        onFactorsEdited={vi.fn()}
        onTermsEdited={vi.fn()}
      />
    </I18nProvider>,
  )

  return { onChange }
}

describe('AssemblyCalculator', () => {
  it('renders the Spanish calculator with one IVA, ISR and DHL', () => {
    renderCalculator('es')

    expect(screen.getByLabelText(es.assembly.ivaFactor)).toBeTruthy()
    expect(screen.getByLabelText(es.assembly.isrFactor)).toBeTruthy()
    expect(screen.getAllByLabelText(es.assembly.dhlCost)).toHaveLength(1)
    expect(screen.getByLabelText(es.assembly.addComponents)).toBeTruthy()
    expect(screen.getByLabelText(es.assembly.addPcb)).toBeTruthy()
    expect(screen.getByRole('checkbox', { name: new RegExp(es.assembly.showVatLegend) })).toBeTruthy()
    expect(screen.getByLabelText(es.assembly.mouserCost).getAttribute('id')).toContain('mouser')
    expect(screen.queryByText('Proyectos')).toBeNull()
  })

  it('adds a Digikey row', () => {
    const { onChange } = renderCalculator('es')

    fireEvent.click(screen.getByRole('button', { name: es.assembly.addDigikey }))

    expect(onChange).toHaveBeenCalled()
    const next = onChange.mock.calls[0]?.[0] as { components: { digikey: unknown[] } }
    expect(next.components.digikey).toHaveLength(1)
  })

  it('uses English copy when the locale is English', () => {
    renderCalculator('en')

    expect(screen.getByLabelText(en.assembly.addComponents)).toBeTruthy()
    expect(screen.getByLabelText(en.assembly.dhlCost)).toBeTruthy()
    expect(screen.queryByText(es.assembly.addComponents)).toBeNull()
  })
})

describe('quote type labels', () => {
  it('names assemblies and projects in Spanish and keeps My AJ as the brand', async () => {
    const { app } = await import('@/shared/i18n/locales/es/app')
    const { common } = await import('@/shared/i18n/locales/es/common')

    expect(es.type.assemblies).toBe('Ensambles')
    expect(es.type.projects).toBe('Proyectos')
    expect(es.type.services_material).toBe('Servicios / material')
    expect(en.type.assemblies).toBe('Assemblies')
    expect(en.type.projects).toBe('Projects')
    expect(app.modules.dashboard).toBe('Tablero')
    expect(common.myAj).toBe('My AJ')
  })
})
