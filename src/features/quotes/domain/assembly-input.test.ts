import { describe, expect, it } from 'vitest'
import { ajComponentsFor, defaultPricingProfile, emptyAssemblyForm, paymentTermsFromDays } from '@/features/quotes/domain/assembly'
import { readAssemblyInput } from '@/features/quotes/domain/assembly-input'
import { componentAmounts } from '@/features/quotes/domain/component-amounts'
import { emptyQuoteForm } from '@/features/quotes/domain/quote'
import { parseCreateQuote } from '@/features/quotes/domain/validation'
import { issuesToFieldErrors } from '@/features/quotes/presentation/messages'
import { quotes as es } from '@/shared/i18n/locales/es/quotes'

describe('paymentTermsFromDays', () => {
  it('maps 30, 60, 90 and 120 and never treats 120 as cash', () => {
    expect(paymentTermsFromDays(30)).toBe('net_30')
    expect(paymentTermsFromDays(60)).toBe('net_60')
    expect(paymentTermsFromDays(90)).toBe('net_90')
    expect(paymentTermsFromDays(120)).toBe('net_120')
    expect(paymentTermsFromDays(0)).toBeNull()
    expect(paymentTermsFromDays(null)).toBeNull()
  })

  it('copies the AJ components factor for the term, including 120 days', () => {
    const profile = defaultPricingProfile('client')
    expect(ajComponentsFor('net_30', profile)).toBe('1.10')
    expect(ajComponentsFor('net_60', profile)).toBe('1.15')
    expect(ajComponentsFor('net_90', profile)).toBe('1.20')
    expect(ajComponentsFor('net_120', profile)).toBe('1.25')
  })
})

describe('readAssemblyInput', () => {
  it('sends cards, per-section ISR and DHL, and Digikey cost without US taxes', () => {
    const form = emptyAssemblyForm()
    form.quantity = '10'
    form.usdSellRate = '20'
    form.paymentTerms = 'net_30'
    form.addVat = true
    form.ajComponents = '1.10'
    form.ajDigikey = '1.10'
    const card = form.cards[0]
    if (!card) throw new Error('missing card')
    card.name = 'Tarjeta 1'
    card.components.mouserUsd = '100'
    card.components.digikey = [{ key: 'dk', digikeyUsd: '100' }]
    card.pcb.purchaseUsd = '20.96'
    card.pcb.shippingUsd = '37.47'
    card.assemblyService.costUsd = '274.88'
    form.dhlComponentsUsd = '35'

    const issues = readAssemblyInput(form, 'MXN', [])
    expect(issues?.addVat).toBe(true)
    expect(issues?.includeComponents).toBe(true)
    expect(issues?.includePcb).toBe(true)
    expect(issues?.paymentTerms).toBe('net_30')
    expect(issues?.cards).toHaveLength(1)
    expect(issues?.cards[0]?.components.digikey).toEqual([{ digikeyUsd: '100.0000' }])
    expect(JSON.stringify(issues)).not.toContain('taxesEua')
    expect(issues?.dhlComponentsUsd).toBe('35.0000')
    expect(issues?.isrComponents).toBe('1.3200')
  })
})

describe('DHL decimals', () => {
  it('accepts 0.0875 and keeps it in the component calculation', () => {
    const form = emptyAssemblyForm()
    form.quantity = '10'
    form.usdSellRate = '20'
    form.paymentTerms = 'net_30'
    form.addVat = false
    form.isrComponents = '1'
    form.ajComponents = '1.12'
    form.ajDigikey = '1.18'
    form.dhlComponentsUsd = '0.0875'
    const card = form.cards[0]
    if (!card) throw new Error('missing card')
    card.name = 'Tarjeta 1'
    card.components.mouserUsd = '175.01'
    card.components.digikey = [{ key: 'dk', digikeyUsd: '34' }]

    const input = readAssemblyInput(form, 'MXN', [])
    expect(input?.dhlComponentsUsd).toBe('0.0875')
    const amounts = componentAmounts({
      mouserUsd: '175.01',
      ivaFactor: '1',
      isrComponents: '1',
      ajComponents: input?.ajComponents ?? '',
      ajDigikey: input?.ajDigikey ?? '',
      dhlComponentsUsd: input?.dhlComponentsUsd ?? '',
      digikey: input?.cards[0]?.components.digikey ?? [],
      sellRate: '20',
      quantity: '10',
      currency: 'MXN',
    })
    expect(amounts.digikeyTaxUsd).toEqual(['34.09'])
    expect(amounts.totalUsd).toBe('236.23')
  })

  it('rejects 5 decimal places on components DHL', () => {
    const values = emptyQuoteForm('3f1c2a4e-7b9d-4e6a-8c1f-2d4b6a8e0c11')
    values.type = 'assemblies'
    values.currency = 'MXN'
    values.assembly.quantity = '10'
    values.assembly.usdSellRate = '20'
    values.assembly.paymentTerms = 'net_60'
    values.assembly.dhlComponentsUsd = '0.08751'
    values.assembly.cards[0]!.name = 'Tarjeta 1'

    const parsed = parseCreateQuote(values)
    expect(parsed.ok).toBe(false)
    if (parsed.ok) return
    expect(parsed.issues).toContainEqual({ path: 'assembly.dhlComponentsUsd', key: 'maxDecimals4' })
    expect(issuesToFieldErrors(es.validation, parsed.issues)['assembly.dhlComponentsUsd']).toBe('Máximo 4 decimales.')
  })
})

describe('capture costs at 4 decimals', () => {
  it('accepts 4 decimals and still shows totals rounded to 2', () => {
    const form = emptyAssemblyForm()
    form.quantity = '10'
    form.usdSellRate = '20'
    form.paymentTerms = 'net_30'
    form.addVat = false
    form.isrComponents = '1'
    form.ajComponents = '1'
    form.ajDigikey = '1'
    form.dhlComponentsUsd = '0'
    const card = form.cards[0]
    if (!card) throw new Error('missing card')
    card.name = 'Tarjeta 1'
    card.components.mouserUsd = '100.125'
    card.components.pendingDigikeyUsd = '1.125'
    card.components.digikey = [{ key: 'dk', digikeyUsd: '34.5' }]
    card.pcb.purchaseUsd = '60.125'
    card.pcb.shippingUsd = '1.5'
    card.assemblyService.costUsd = '212.125'

    const input = readAssemblyInput(form, 'MXN', [])
    expect(input?.cards[0]?.components.mouserUsd).toBe('100.1250')
    expect(input?.cards[0]?.components.digikey).toEqual([{ digikeyUsd: '34.5000' }])
    expect(input?.cards[0]?.pcb.purchaseUsd).toBe('60.1250')
    expect(input?.cards[0]?.pcb.shippingUsd).toBe('1.5000')
    expect(input?.cards[0]?.assemblyService.costUsd).toBe('212.1250')
    expect(JSON.stringify(input)).not.toContain('pendingDigikey')
    const amounts = componentAmounts({
      mouserUsd: input?.cards[0]?.components.mouserUsd ?? '',
      ivaFactor: '1',
      isrComponents: '1',
      ajComponents: '1',
      ajDigikey: '1',
      dhlComponentsUsd: '0',
      digikey: [],
      sellRate: '20',
      quantity: '10',
      currency: 'MXN',
    })
    expect(amounts.mouserAjUsd).toBe('100.13')
  })

  it('rejects 5 decimals on every capture cost, including the pending Digikey field', () => {
    const values = emptyQuoteForm('3f1c2a4e-7b9d-4e6a-8c1f-2d4b6a8e0c11')
    values.type = 'assemblies'
    values.currency = 'MXN'
    values.assembly.quantity = '10'
    values.assembly.usdSellRate = '20'
    values.assembly.paymentTerms = 'net_60'
    const card = values.assembly.cards[0]
    if (!card) throw new Error('missing card')
    card.name = 'Tarjeta 1'
    card.components.mouserUsd = '1.12345'
    card.components.pendingDigikeyUsd = '2.12345'
    card.components.digikey = [{ key: 'dk', digikeyUsd: '3.12345' }]
    card.pcb.purchaseUsd = '4.12345'
    card.pcb.shippingUsd = '5.12345'
    card.assemblyService.costUsd = '6.12345'

    const parsed = parseCreateQuote(values)
    expect(parsed.ok).toBe(false)
    if (parsed.ok) return
    const paths = parsed.issues.filter((issue) => issue.key === 'maxDecimals4').map((issue) => issue.path)
    expect(paths).toEqual([
      'assembly.cards.0.components.mouserUsd',
      'assembly.cards.0.components.pendingDigikeyUsd',
      'assembly.cards.0.components.digikey.0.digikeyUsd',
      'assembly.cards.0.pcb.purchaseUsd',
      'assembly.cards.0.pcb.shippingUsd',
      'assembly.cards.0.assemblyService.costUsd',
    ])
    const errors = issuesToFieldErrors(es.validation, parsed.issues)
    expect(errors['assembly.cards.0.components.mouserUsd']).toBe('Máximo 4 decimales.')
    expect(errors['assembly.cards.0.components.pendingDigikeyUsd']).toBe('Máximo 4 decimales.')
  })
})

describe('parseCreateQuote assembly', () => {
  it('does not send free lines as the source of the document', () => {
    const values = emptyQuoteForm('3f1c2a4e-7b9d-4e6a-8c1f-2d4b6a8e0c11')
    values.type = 'assemblies'
    values.currency = 'MXN'
    values.assembly.quantity = '10'
    values.assembly.usdSellRate = '20'
    values.assembly.paymentTerms = 'net_60'
    values.assembly.cards[0]!.name = 'Tarjeta 1'
    values.assembly.cards[0]!.components.mouserUsd = '100'
    values.items = [{ key: 'free', description: 'Extra', quantity: '1', unitPrice: '5' }]

    const parsed = parseCreateQuote(values)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.payload.assembly?.cards).toHaveLength(1)
    expect(parsed.payload.assembly?.includeComponents).toBe(true)
    expect(parsed.payload.assembly?.includePcb).toBe(true)
    expect(parsed.payload.exchangeRate).toBe('20.000000')
  })

  it('does not require a section that is turned off and still sends what was captured', () => {
    const values = emptyQuoteForm('3f1c2a4e-7b9d-4e6a-8c1f-2d4b6a8e0c11')
    values.type = 'assemblies'
    values.currency = 'MXN'
    values.assembly.quantity = '10'
    values.assembly.usdSellRate = '20'
    values.assembly.paymentTerms = 'net_60'
    values.assembly.ajComponents = ''
    values.assembly.ajPcb = 'no'
    values.assembly.cards[0]!.name = 'Tarjeta 1'
    values.assembly.cards[0]!.includeComponents = false
    values.assembly.cards[0]!.includePcb = false
    values.assembly.cards[0]!.components.mouserUsd = '175.01'
    values.assembly.cards[0]!.pcb.purchaseUsd = 'abc'
    values.assembly.cards[0]!.assemblyService.costUsd = '212'

    const parsed = parseCreateQuote(values)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.payload.assembly?.includeComponents).toBe(false)
    expect(parsed.payload.assembly?.includePcb).toBe(false)
    expect(parsed.payload.assembly?.cards[0]?.components.mouserUsd).toBe('175.0100')
    expect(parsed.payload.assembly?.cards[0]?.pcb.purchaseUsd).toBe('0.0000')
    expect(parsed.payload.assembly?.cards[0]?.assemblyService.costUsd).toBe('212.0000')
  })

  it('still requires the assembly section when the other two are off', () => {
    const values = emptyQuoteForm('3f1c2a4e-7b9d-4e6a-8c1f-2d4b6a8e0c11')
    values.type = 'assemblies'
    values.currency = 'MXN'
    values.assembly.quantity = '10'
    values.assembly.usdSellRate = '20'
    values.assembly.paymentTerms = 'net_60'
    values.assembly.cards[0]!.includeComponents = false
    values.assembly.cards[0]!.includePcb = false
    values.assembly.ajAssembly = ''
    values.assembly.cards[0]!.name = 'Tarjeta 1'

    const parsed = parseCreateQuote(values)
    expect(parsed.ok).toBe(false)
  })

  it('requires components only while that section is on', () => {
    const values = emptyQuoteForm('3f1c2a4e-7b9d-4e6a-8c1f-2d4b6a8e0c11')
    values.type = 'assemblies'
    values.currency = 'MXN'
    values.assembly.quantity = '10'
    values.assembly.usdSellRate = '20'
    values.assembly.paymentTerms = 'net_60'
    values.assembly.ajComponents = ''
    values.assembly.cards[0]!.name = 'Tarjeta 1'
    values.assembly.cards[0]!.includePcb = false

    expect(parseCreateQuote(values).ok).toBe(false)
    values.assembly.cards[0]!.includeComponents = false
    expect(parseCreateQuote(values).ok).toBe(true)
  })

  it('sends each card with its own parts and skips the assembly fields of a card without assembly', () => {
    const values = emptyQuoteForm('3f1c2a4e-7b9d-4e6a-8c1f-2d4b6a8e0c11')
    values.type = 'assemblies'
    values.currency = 'MXN'
    values.assembly.quantity = '10'
    values.assembly.usdSellRate = '20'
    values.assembly.paymentTerms = 'net_60'
    values.assembly.cards[0]!.name = 'Tarjeta 1'
    values.assembly.cards[0]!.includeAssembly = false
    values.assembly.cards[0]!.components.mouserUsd = '175.01'
    values.assembly.cards[0]!.pcb.purchaseUsd = '60'
    values.assembly.cards[0]!.assemblyService.costUsd = 'abc'

    const parsed = parseCreateQuote(values)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const card = parsed.payload.assembly?.cards[0]
    expect(card?.includeComponents).toBe(true)
    expect(card?.includePcb).toBe(true)
    expect(card?.includeAssembly).toBe(false)
    expect(card?.assemblyService.costUsd).toBe('0.0000')
    expect(parsed.payload.assembly?.includeComponents).toBe(true)
    expect(parsed.payload.assembly?.includePcb).toBe(true)
  })
})
