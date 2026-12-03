import { describe, expect, it } from 'vitest'
import { ajComponentsFor, defaultPricingProfile, emptyAssemblyForm } from '@/features/quotes/domain/assembly'
import { readAssemblyInput, type AssemblyFieldIssue } from '@/features/quotes/domain/assembly-input'
import { emptyQuoteForm } from '@/features/quotes/domain/quote'
import { parseCreateQuote } from '@/features/quotes/domain/validation'

describe('ajComponentsFor', () => {
  const profile = defaultPricingProfile('client')

  it('copies the client factor for the payment term', () => {
    expect(ajComponentsFor('cash', profile)).toBe('1')
    expect(ajComponentsFor('net_30', profile)).toBe('1.1')
    expect(ajComponentsFor('net_60', profile)).toBe('1.15')
    expect(ajComponentsFor('net_90', profile)).toBe('1.2')
  })
})

describe('readAssemblyInput', () => {
  it('builds the sample MXN assembly body with one IVA, ISR and DHL', () => {
    const form = emptyAssemblyForm()
    form.quantity = '10'
    form.usdSellRate = '20'
    form.usdBuyRate = '20'
    form.exchangeRateSource = 'manual'
    form.paymentTerms = 'net_60'
    form.ivaFactor = '1.16'
    form.isrFactor = '1.32'
    form.dhlUsd = '35'
    form.ajComponents = '1.15'
    form.ajDigikey = '1.18'
    form.ajPcb = '3.35'
    form.releaseFactor = '0.19'
    form.ajAssembly = '1.4'
    form.components.mouserUsd = '274.27'
    form.pcb.purchaseUsd = '20.96'
    form.pcb.shippingUsd = '37.47'
    form.assemblyService.costUsd = '274.88'

    const issues: AssemblyFieldIssue[] = []
    const input = readAssemblyInput(form, 'MXN', issues)

    expect(issues).toEqual([])
    expect(input).toMatchObject({
      quantity: 10,
      usdSellRate: '20.000000',
      usdBuyRate: '20.000000',
      exchangeRateSource: 'manual',
      exchangeRateDate: null,
      paymentTerms: 'net_60',
      showVatLegend: false,
      ivaFactor: '1.1600',
      isrFactor: '1.3200',
      dhlUsd: '35.00',
      ajComponents: '1.1500',
      ajPcb: '3.3500',
      releaseFactor: '0.1900',
      ajAssembly: '1.4000',
      includeComponents: true,
      includePcb: true,
      components: { mouserUsd: '274.27', digikey: [] },
      pcb: { purchaseUsd: '20.96', shippingUsd: '37.47' },
      assemblyService: { costUsd: '274.88' },
    })
  })

  it('forces the sell rate to 1 in USD and drops a Frankfurter date', () => {
    const form = emptyAssemblyForm()
    form.usdSellRate = '1'
    form.exchangeRateSource = 'frankfurter'
    form.exchangeRateDate = '2026-12-02'

    const issues: AssemblyFieldIssue[] = []
    const input = readAssemblyInput(form, 'USD', issues)

    expect(issues).toEqual([])
    expect(input?.usdSellRate).toBe('1.000000')
    expect(input?.exchangeRateSource).toBe('manual')
    expect(input?.exchangeRateDate).toBeNull()
  })
})

describe('parseCreateQuote assembly', () => {
  it('sends assembly and does not add a second VAT on top', () => {
    const values = emptyQuoteForm('3f1c2a4e-7b9d-4e6a-8c1f-2d4b6a8e0c11')
    values.type = 'assemblies'
    values.currency = 'MXN'
    values.includeVat = true
    values.vatPercent = '16'
    values.assembly.quantity = '10'
    values.assembly.usdSellRate = '20'
    values.assembly.paymentTerms = 'net_60'
    values.assembly.ajComponents = '1.15'
    values.assembly.components.mouserUsd = '274.27'
    values.assembly.pcb.purchaseUsd = '20.96'
    values.assembly.pcb.shippingUsd = '37.47'
    values.assembly.assemblyService.costUsd = '274.88'
    values.items = [{ key: 'free', description: 'Envío', quantity: '1', unitPrice: '0' }]

    const parsed = parseCreateQuote(values)

    expect(parsed.ok).toBe(true)

    if (!parsed.ok) {
      return
    }

    expect(parsed.payload.includeVat).toBe(false)
    expect(parsed.payload.vatRate).toBe('0.0000')
    expect(parsed.payload.exchangeRate).toBe('20.000000')
    expect(parsed.payload.assembly?.dhlUsd).toBe('0.00')
    expect(parsed.payload.assembly?.ivaFactor).toBe('1.1600')
    expect(parsed.payload.items).toEqual([{ description: 'Envío', quantity: '1.0000', unitPrice: '0.0000' }])
  })
})
