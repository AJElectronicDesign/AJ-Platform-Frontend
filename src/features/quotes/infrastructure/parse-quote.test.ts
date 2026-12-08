import { describe, expect, it } from 'vitest'
import { parseAssemblyCalculation } from '@/features/quotes/infrastructure/parse-quote'

function calculateResponse() {
  return {
    currency: 'MXN',
    subtotal: '2552.00',
    vatAmount: '0.00',
    total: '2552.00',
    lines: [
      {
        description: 'Componentes',
        quantity: '1.0000',
        unitPrice: '127.6000',
        lineTotal: '127.60',
        source: 'calc',
        calcSection: 'components',
        cardId: null,
      },
    ],
    assembly: {
      quantity: 1,
      usdSellRate: '20.000000',
      usdBuyRate: '20.000000',
      exchangeRateSource: 'manual',
      exchangeRateDate: null,
      paymentTerms: 'net_60',
      addVat: true,
      ivaFactor: '1.1600',
      issuedOn: '2026-12-03',
      factors: {
        isrComponents: '1.3200',
        dhlComponentsUsd: '0.00',
        isrPcb: '1.3200',
        dhlPcbUsd: '0.00',
        isrAssembly: '1.3200',
        dhlAssemblyUsd: '0.00',
        ajComponents: '1.1000',
        ajDigikey: '1.1000',
        ajPcb: '3.3500',
        ajAssembly: '1.4000',
        releaseFactor: '0.1900',
      },
      cards: [
        {
          id: 'card-1',
          position: 1,
          name: 'Tarjeta',
          components: {
            excelName: null,
            mpnCount: null,
            unavailableCount: null,
            leadTime: null,
            mouserUsd: '100.00',
            mouserIvaUsd: '16.00',
            mouserAjUsd: '127.60',
            digikey: [],
            totalUsd: '127.60',
            totalCurrency: '2552.00',
            perPiece: '2552.00',
            chargedCurrency: '2552.00',
          },
          pcb: {
            name: null,
            layers: null,
            size: null,
            color: null,
            leadTime: null,
            hasImage: false,
            purchaseUsd: '0.00',
            shippingUsd: '0.00',
            taxUsd: '0.00',
            releaseUsd: '0.00',
            totalUsd: '0.00',
            ajUsd: '0.00',
            totalCurrency: '0.00',
            perPiece: '0.00',
            chargedCurrency: '0.00',
          },
          assemblyService: {
            name: null,
            layers: null,
            mpn: null,
            smt: null,
            th: null,
            leadTime: null,
            costUsd: '0.00',
            taxUsd: '0.00',
            ajUsd: '0.00',
            totalCurrency: '0.00',
            perPiece: '0.00',
            chargedCurrency: '0.00',
          },
        },
      ],
    },
    preview: {
      persisted: false,
      locale: 'es',
      issuedOn: '2026-12-03',
      city: null,
      projectName: null,
      companyName: null,
      attentionTo: null,
      requestedByName: null,
      requestedByEmail: null,
      paymentTerms: 'net_60',
      notes: null,
      addVat: true,
      showVatBreakdown: false,
      rows: [
        {
          position: 1,
          kind: 'components',
          cardId: 'card-1',
          description: 'Componentes',
          quantity: '1.0000',
          unitPrice: '2552.0000',
          lineTotal: '2552.00',
        },
      ],
      subtotal: '2552.00',
      vatAmount: '0.00',
      total: '2552.00',
      signedByName: null,
      signedByEmail: null,
      signedAt: null,
      issuer: {
        legalName: 'AJ ELECTRONIC DESIGN S.A DE C.V',
        address: 'Enrique Díaz de León 157, Zapopan, Jalisco',
        phone: '33 27 33 09 62',
        email: 'contact@aj-electronic-design.com',
      },
    },
  }
}

describe('parseAssemblyCalculation', () => {
  it('accepts a calculate preview whose project name is null', () => {
    const parsed = parseAssemblyCalculation(calculateResponse())

    expect(parsed.preview?.projectName).toBeNull()
    expect(parsed.preview?.companyName).toBeNull()
    expect(parsed.preview?.attentionTo).toBeNull()
    expect(parsed.preview?.city).toBeNull()
    expect(parsed.preview?.notes).toBeNull()
    expect(parsed.preview?.requestedByName).toBeNull()
    expect(parsed.preview?.requestedByEmail).toBeNull()
    expect(parsed.assembly.exchangeRateDate).toBeNull()
    expect(parsed.assembly.cards[0]?.pcb.name).toBeNull()
    expect(parsed.assembly.cards[0]?.pcb.hasImage).toBe(false)
    expect(parsed.assembly.cards[0]?.components.mouserAjUsd).toBe('127.60')
    expect(parsed.lines[0]?.cardId).toBeNull()
    expect(parsed.assembly.includeComponents).toBe(true)
    expect(parsed.assembly.includePcb).toBe(true)
  })

  it('loads saved section flags and defaults them to true when the response omits them', () => {
    const withFlags = calculateResponse()
    Object.assign(withFlags.assembly, { includeComponents: false, includePcb: true })
    expect(parseAssemblyCalculation(withFlags).assembly.includeComponents).toBe(false)
    expect(parseAssemblyCalculation(withFlags).assembly.includePcb).toBe(true)

    const omitted = calculateResponse()
    expect(parseAssemblyCalculation(omitted).assembly.includeComponents).toBe(true)
    expect(parseAssemblyCalculation(omitted).assembly.includePcb).toBe(true)
  })
})
