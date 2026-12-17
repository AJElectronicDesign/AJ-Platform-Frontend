import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { emptyAssemblyForm, type AssemblyCalculation } from '@/features/quotes/domain/assembly'
import { AssemblyCalculator } from '@/features/quotes/presentation/components/assembly-calculator'
import { focusFirstQuoteField } from '@/features/quotes/presentation/messages'
import { I18nProvider } from '@/shared/i18n'
import { ThemeProvider } from '@/shared/theme/theme-context'
import { quotes as es } from '@/shared/i18n/locales/es/quotes'
import { quotes as en } from '@/shared/i18n/locales/en/quotes'

function renderCalculator(
  locale: 'es' | 'en',
  preview: AssemblyCalculation | null = null,
  fieldErrors: Record<string, string> = {},
) {
  window.localStorage.setItem('aj-locale', locale)
  window.localStorage.setItem('aj-theme', 'light')
  const onChange = vi.fn()
  const assembly = emptyAssemblyForm()
  assembly.quantity = '10'
  assembly.usdSellRate = '20'
  assembly.paymentTerms = 'net_60'

  render(
    <I18nProvider>
      <ThemeProvider>
        <AssemblyCalculator
          assembly={assembly}
          currency="MXN"
          disabled={false}
          fieldErrors={fieldErrors}
          preview={preview}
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
      </ThemeProvider>
    </I18nProvider>,
  )
  return { onChange }
}

describe('AssemblyCalculator', () => {
  it('renders cards and the VAT switch in Spanish', () => {
    renderCalculator('es')
    expect(screen.getByRole('button', { name: es.assembly.addCard })).toBeTruthy()
    expect(screen.getByRole('checkbox', { name: new RegExp(es.assembly.addVat) })).toBeTruthy()
    expect(screen.getByRole('checkbox', { name: es.assembly.addComponents })).toHaveProperty('checked', true)
    expect(screen.getByRole('checkbox', { name: es.assembly.addPcb })).toHaveProperty('checked', true)
    expect(screen.getByRole('checkbox', { name: es.assembly.addAssembly })).toHaveProperty('checked', true)
    expect(screen.getByRole('checkbox', { name: es.assembly.addAssembly }).id).toBe('quote-add-assembly')
    expect(screen.getAllByDisplayValue('1.16').every((field) => field.hasAttribute('readonly'))).toBe(true)
    expect(screen.queryByText(es.assembly.calcLines)).toBeNull()
    expect(screen.queryByText(es.assembly.manualItems)).toBeNull()
    expect(screen.queryByText('Solo se guarda el nombre del archivo.')).toBeNull()
    expect(screen.getByLabelText(es.assembly.pcbAjUsd).className).toContain('bg-brand-50')
    expect(screen.getByLabelText(es.assembly.mouserAj).className).toContain('bg-brand-50')
    expect(screen.getByLabelText(es.assembly.assemblyAjUsd).className).toContain('bg-brand-50')
  })

  it('shows the server Mouser amount when the calculation includes it', () => {
    const assembly = emptyAssemblyForm()
    assembly.cards[0].components.mouserUsd = '100'
    window.localStorage.setItem('aj-locale', 'es')
    window.localStorage.setItem('aj-theme', 'light')
    const preview = {
      currency: 'MXN',
      subtotal: '0.00',
      vatAmount: '0.00',
      total: '0.00',
      lines: [],
      preview: null,
      assembly: {
        cards: [
          {
            components: { mouserAjUsd: '127.60', digikey: [] },
            pcb: { ajUsd: '0.00' },
            assemblyService: { ajUsd: '0.00' },
          },
        ],
      },
    } as unknown as AssemblyCalculation

    render(
      <I18nProvider>
        <ThemeProvider>
          <AssemblyCalculator
            assembly={assembly}
            currency="MXN"
            disabled={false}
            fieldErrors={{}}
            preview={preview}
            rate={null}
            rateStatus="idle"
            profile={null}
            profileFailed={false}
            buyFollowsSell
            onChange={vi.fn()}
            onCurrency={vi.fn()}
            onBuyEdited={vi.fn()}
            onFactorsEdited={vi.fn()}
            onTermsEdited={vi.fn()}
          />
        </ThemeProvider>
      </I18nProvider>,
    )

    expect(screen.getByLabelText(es.assembly.mouserAj)).toHaveProperty('value', '127.60')
  })

  it('prices Mouser locally when the other card fields are empty', () => {
    window.localStorage.setItem('aj-locale', 'es')
    window.localStorage.setItem('aj-theme', 'light')

    function Harness() {
      const [assembly, setAssembly] = useState(() => {
        const form = emptyAssemblyForm()
        form.cards[0].name = ''
        form.paymentTerms = ''
        form.usdSellRate = '20'
        form.quantity = '10'
        form.ajComponents = '1.10'
        return form
      })

      return (
        <I18nProvider>
          <ThemeProvider>
            <AssemblyCalculator
              assembly={assembly}
              currency="MXN"
              disabled={false}
              fieldErrors={{}}
              preview={null}
              rate={null}
              rateStatus="idle"
              profile={null}
              profileFailed={false}
              buyFollowsSell
              onChange={setAssembly}
              onCurrency={vi.fn()}
              onBuyEdited={vi.fn()}
              onFactorsEdited={vi.fn()}
              onTermsEdited={vi.fn()}
            />
          </ThemeProvider>
        </I18nProvider>
      )
    }

    render(<Harness />)
    expect(screen.getByLabelText(es.assembly.cardName)).toHaveProperty('value', '')
    fireEvent.change(screen.getByLabelText(es.assembly.mouserCost), { target: { value: '100' } })

    expect(screen.getByLabelText(es.assembly.mouserIva)).toHaveProperty('value', '116.00')
    expect(screen.getByLabelText(es.assembly.mouserAj)).toHaveProperty('value', '127.60')
    expect(screen.getByLabelText(es.assembly.totalComponentsUsd)).toHaveProperty('value', '127.60')
    expect(screen.getByLabelText('Total Components (MXN)')).toHaveProperty('value', '2,552.00')
    expect(screen.getByLabelText('Per Component (MXN)')).toHaveProperty('value', '255.20')
  })

  it('shows the Digikey row and keeps it out of the components total', () => {
    window.localStorage.setItem('aj-locale', 'es')
    window.localStorage.setItem('aj-theme', 'light')

    function Harness() {
      const [assembly, setAssembly] = useState(() => {
        const form = emptyAssemblyForm()
        form.usdSellRate = '20'
        form.quantity = '10'
        form.addVat = false
        form.isrComponents = '1'
        form.ajComponents = '1.12'
        form.ajDigikey = '1.18'
        form.dhlComponentsUsd = '0.0875'
        form.cards[0].components.mouserUsd = '175.01'
        form.cards[0].components.digikey = [{ key: 'dk', digikeyUsd: '34' }]
        return form
      })

      return (
        <I18nProvider>
          <ThemeProvider>
            <AssemblyCalculator
              assembly={assembly}
              currency="MXN"
              disabled={false}
              fieldErrors={{}}
              preview={null}
              rate={null}
              rateStatus="idle"
              profile={null}
              profileFailed={false}
              buyFollowsSell
              onChange={setAssembly}
              onCurrency={vi.fn()}
              onBuyEdited={vi.fn()}
              onFactorsEdited={vi.fn()}
              onTermsEdited={vi.fn()}
            />
          </ThemeProvider>
        </I18nProvider>
      )
    }

    render(<Harness />)
    expect(screen.getByLabelText(es.assembly.mouserIva)).toHaveProperty('value', '175.01')
    expect(screen.getByLabelText(es.assembly.mouserAj)).toHaveProperty('value', '196.01')
    expect(es.assembly.digikeyTax).toBe('Impuestos (USD)')
    expect(en.assembly.digikeyTax).toBe('Taxes (USD)')
    expect(screen.queryByText('Taxes EUA (USD)')).toBeNull()
    expect(document.getElementById('dk-tax-dk')).toHaveProperty('value', '34.09')
    expect(document.getElementById('dk-aj-dk')).toHaveProperty('value', '40.22')
    expect(screen.getByLabelText(es.assembly.totalComponentsUsd)).toHaveProperty('value', '236.23')
    fireEvent.change(document.getElementById('quote-assembly-cards-0-components-pendingDigikeyUsd') as HTMLInputElement, { target: { value: '123' } })
    expect(document.getElementById('dk-pending-tax')).toHaveProperty('value', '123.09')
    expect(document.getElementById('dk-pending-aj')).toHaveProperty('value', '145.24')
    expect(screen.getByLabelText(es.assembly.totalComponentsUsd)).toHaveProperty('value', '236.23')
    expect(screen.getByLabelText('Total Components (MXN)')).toHaveProperty('value', '4,724.69')
    expect(screen.getByLabelText('Per Component (MXN)')).toHaveProperty('value', '472.47')
    fireEvent.change(screen.getByLabelText(es.assembly.isrComponents), { target: { value: '2' } })
    expect(document.getElementById('dk-tax-dk')).toHaveProperty('value', '68.09')
    expect(document.getElementById('dk-pending-tax')).toHaveProperty('value', '246.09')
  })

  it('shows five DHL decimals on the field and focuses that field', () => {
    renderCalculator('es', null, { 'assembly.dhlComponentsUsd': es.validation.maxDecimals4 })
    const field = screen.getByLabelText(es.assembly.dhlComponents, { exact: false })
    expect(field.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText(es.validation.maxDecimals4)).toBeTruthy()
    expect(focusFirstQuoteField({ 'assembly.dhlComponentsUsd': es.validation.maxDecimals4 })).toBe(true)
    expect(document.activeElement).toBe(field)
  })

  it('shows five Mouser decimals on the field and focuses it', () => {
    const path = 'assembly.cards.0.components.mouserUsd'
    renderCalculator('es', null, { [path]: es.validation.maxDecimals4 })
    const field = document.getElementById('quote-assembly-cards-0-components-mouserUsd')
    expect(field?.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getAllByText(es.validation.maxDecimals4).length).toBeGreaterThan(0)
    expect(focusFirstQuoteField({ [path]: es.validation.maxDecimals4 })).toBe(true)
    expect(document.activeElement).toBe(field)
  })

  it('hides a section without clearing it, and can show assembly alone, with PCB, or with components', () => {
    window.localStorage.setItem('aj-locale', 'es')
    window.localStorage.setItem('aj-theme', 'light')

    function Harness() {
      const [assembly, setAssembly] = useState(emptyAssemblyForm)
      return (
        <I18nProvider>
          <ThemeProvider>
            <AssemblyCalculator
              assembly={assembly}
              currency="MXN"
              disabled={false}
              fieldErrors={{}}
              preview={null}
              rate={null}
              rateStatus="idle"
              profile={null}
              profileFailed={false}
              buyFollowsSell
              onChange={setAssembly}
              onCurrency={vi.fn()}
              onBuyEdited={vi.fn()}
              onFactorsEdited={vi.fn()}
              onTermsEdited={vi.fn()}
            />
          </ThemeProvider>
        </I18nProvider>
      )
    }

    render(<Harness />)
    fireEvent.change(screen.getByLabelText(es.assembly.mouserCost), { target: { value: '175.01' } })
    fireEvent.change(screen.getByLabelText(es.assembly.purchaseCost), { target: { value: '60.6' } })

    fireEvent.click(screen.getByRole('checkbox', { name: es.assembly.addPcb }))
    expect(screen.queryByRole('heading', { level: 3, name: es.assembly.pcbTitle })).toBeNull()
    expect(screen.queryByLabelText(es.assembly.purchaseCost)).toBeNull()
    expect(screen.getByRole('heading', { level: 3, name: es.assembly.componentsTitle })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 3, name: es.assembly.assemblyTitle })).toBeTruthy()

    fireEvent.click(screen.getByRole('checkbox', { name: es.assembly.addComponents }))
    expect(screen.queryByRole('heading', { level: 3, name: es.assembly.componentsTitle })).toBeNull()
    expect(screen.getByRole('heading', { level: 3, name: es.assembly.assemblyTitle })).toBeTruthy()

    fireEvent.click(screen.getByRole('checkbox', { name: es.assembly.addComponents }))
    expect(screen.getByLabelText(es.assembly.mouserCost)).toHaveProperty('value', '175.01')
    fireEvent.click(screen.getByRole('checkbox', { name: es.assembly.addPcb }))
    expect(screen.getByLabelText(es.assembly.purchaseCost)).toHaveProperty('value', '60.6')

    fireEvent.click(screen.getByRole('checkbox', { name: es.assembly.addAssembly }))
    expect(screen.queryByRole('heading', { level: 3, name: es.assembly.assemblyTitle })).toBeNull()
    expect(screen.getByRole('heading', { level: 3, name: es.assembly.componentsTitle })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 3, name: es.assembly.pcbTitle })).toBeTruthy()
  })

  it('adds a second card', () => {
    const { onChange } = renderCalculator('es')
    fireEvent.click(screen.getByRole('button', { name: es.assembly.addCard }))
    const next = onChange.mock.calls[0]?.[0] as { cards: unknown[] }
    expect(next.cards).toHaveLength(2)
  })

  it('uses English labels in English', () => {
    renderCalculator('en')
    expect(screen.getByRole('button', { name: en.assembly.addCard })).toBeTruthy()
    expect(screen.queryByText(es.assembly.addCard)).toBeNull()
  })
})

describe('quote type labels', () => {
  it('names assemblies and projects in Spanish and keeps My AJ as the brand', async () => {
    const { app } = await import('@/shared/i18n/locales/es/app')
    const { common } = await import('@/shared/i18n/locales/es/common')
    expect(es.type.assemblies).toBe('Ensambles')
    expect(es.type.projects).toBe('Proyectos')
    expect(en.type.assemblies).toBe('Assemblies')
    expect(app.modules.dashboard).toBe('Tablero')
    expect(common.myAj).toBe('My AJ')
    expect(common.theme.dark).toBe('Modo oscuro')
  })
})
