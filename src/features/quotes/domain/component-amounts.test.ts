import { describe, expect, it } from 'vitest'
import { assemblyServiceAmounts, componentAmounts, pcbAmounts, withDigikeyInPreview } from '@/features/quotes/domain/component-amounts'
import type { QuotePreview } from '@/features/quotes/domain/preview'

describe('componentAmounts', () => {
  it('prices Mouser 100 with IVA 1.16 and AJ 1.10, then converts 10 pieces at 20', () => {
    const amounts = componentAmounts({
      mouserUsd: '100',
      ivaFactor: '1.16',
      isrComponents: '1',
      ajComponents: '1.10',
      ajDigikey: '1.10',
      dhlComponentsUsd: '0',
      digikey: [],
      sellRate: '20',
      quantity: '10',
      currency: 'MXN',
    })

    expect(amounts.mouserIvaUsd).toBe('116.00')
    expect(amounts.mouserAjUsd).toBe('127.60')
    expect(amounts.totalUsd).toBe('127.60')
    expect(amounts.totalCurrency).toBe('2552.00')
    expect(amounts.perPiece).toBe('255.20')
  })

  it('adds every Digikey row to the Mouser AJ after IVA, ISR and DHL', () => {
    const amounts = componentAmounts({
      mouserUsd: '175.01',
      ivaFactor: '1.16',
      isrComponents: '1',
      ajComponents: '1.12',
      ajDigikey: '1.18',
      dhlComponentsUsd: '0.0875',
      digikey: [{ digikeyUsd: '34' }],
      sellRate: '20',
      quantity: '10',
      currency: 'MXN',
    })

    expect(amounts.mouserIvaUsd).toBe('203.01')
    expect(amounts.mouserAjUsd).toBe('227.37')
    expect(amounts.digikeyTaxUsd).toEqual(['39.53'])
    expect(amounts.digikeyAjUsd).toEqual(['46.64'])
    expect(amounts.totalUsd).toBe('274.02')
    expect(amounts.totalCurrency).toBe('5480.31')
    expect(amounts.perPiece).toBe('548.03')
  })

  it('prices Digikey with IVA 1 and ISR 1 as cost plus DHL', () => {
    const amounts = componentAmounts({
      mouserUsd: '175.01',
      ivaFactor: '1',
      isrComponents: '1',
      ajComponents: '1.12',
      ajDigikey: '1.18',
      dhlComponentsUsd: '0.0875',
      digikey: [{ digikeyUsd: '34' }],
      sellRate: '20',
      quantity: '10',
      currency: 'MXN',
    })

    expect(amounts.digikeyTaxUsd).toEqual(['34.09'])
    expect(amounts.digikeyAjUsd).toEqual(['40.22'])
  })

  it('shows a pending Digikey row without adding it to the total', () => {
    const amounts = componentAmounts({
      mouserUsd: '175.01',
      ivaFactor: '1',
      isrComponents: '1',
      ajComponents: '1.12',
      ajDigikey: '1.18',
      dhlComponentsUsd: '0.0875',
      digikey: [{ digikeyUsd: '34' }],
      pendingDigikeyUsd: '123',
      sellRate: '20',
      quantity: '10',
      currency: 'MXN',
    })

    expect(amounts.mouserAjUsd).toBe('196.01')
    expect(amounts.digikeyTaxUsd).toEqual(['34.09'])
    expect(amounts.digikeyAjUsd).toEqual(['40.22'])
    expect(amounts.pendingDigikeyTaxUsd).toBe('123.09')
    expect(amounts.pendingDigikeyAjUsd).toBe('145.24')
    expect(amounts.totalUsd).toBe('236.23')
    expect(amounts.totalCurrency).toBe('4724.69')
    expect(amounts.perPiece).toBe('472.47')
  })

  it('keeps the unrounded Mouser AJ when converting 175.01 at factor 1.12', () => {
    const amounts = componentAmounts({
      mouserUsd: '175.01',
      ivaFactor: '1.00',
      isrComponents: '1',
      ajComponents: '1.12',
      ajDigikey: '1.10',
      dhlComponentsUsd: '0',
      digikey: [],
      sellRate: '20',
      quantity: '10',
      currency: 'MXN',
    })

    expect(amounts.mouserIvaUsd).toBe('175.01')
    expect(amounts.mouserAjUsd).toBe('196.01')
    expect(amounts.totalUsd).toBe('196.01')
    expect(amounts.totalCurrency).toBe('3920.22')
    expect(amounts.perPiece).toBe('392.02')
  })

  it('prices Mouser even when the exchange rate and quantity are blank', () => {
    const amounts = componentAmounts({
      mouserUsd: '100',
      ivaFactor: '1.16',
      isrComponents: '1',
      ajComponents: '1.1',
      ajDigikey: '',
      dhlComponentsUsd: '',
      digikey: [],
      sellRate: '',
      quantity: '',
      currency: '',
    })

    expect(amounts.mouserIvaUsd).toBe('116.00')
    expect(amounts.mouserAjUsd).toBe('127.60')
    expect(amounts.totalUsd).toBe('127.60')
    expect(amounts.totalCurrency).toBeNull()
    expect(amounts.perPiece).toBeNull()
  })

  it('prices the contract PCB example', () => {
    const amounts = pcbAmounts({
      purchaseUsd: '20.96',
      shippingUsd: '37.47',
      ivaFactor: '1.16',
      isrPcb: '1.32',
      releaseFactor: '0.19',
      dhlPcbUsd: '35',
      ajPcb: '3.35',
      sellRate: '20',
      quantity: '10',
      currency: 'MXN',
    })

    expect(amounts.taxUsd).toBe('89.47')
    expect(amounts.extraUsd).toBe('52.00')
    expect(amounts.totalUsd).toBe('141.47')
    expect(amounts.ajUsd).toBe('473.91')
    expect(amounts.totalCurrency).toBe('9478.28')
    expect(amounts.perPiece).toBe('947.83')
  })

  it('matches the unrounded PCB example from the previous page', () => {
    const amounts = pcbAmounts({
      purchaseUsd: '60.6',
      shippingUsd: '1',
      ivaFactor: '1',
      isrPcb: '1',
      releaseFactor: '0.39',
      dhlPcbUsd: '30',
      ajPcb: '1.8',
      sellRate: '20',
      quantity: '10',
      currency: 'MXN',
    })

    expect(amounts.taxUsd).toBe('61.60')
    expect(amounts.extraUsd).toBe('54.02')
    expect(amounts.totalUsd).toBe('115.62')
    expect(amounts.ajUsd).toBe('208.12')
    expect(amounts.totalCurrency).toBe('4162.46')
    expect(amounts.perPiece).toBe('416.25')
  })

  it('prices the contract assembly example', () => {
    const amounts = assemblyServiceAmounts({
      costUsd: '274.88',
      ivaFactor: '1.16',
      isrAssembly: '1.32',
      ajAssembly: '1.40',
      sellRate: '20',
      quantity: '10',
      currency: 'MXN',
    })

    expect(amounts.taxUsd).toBe('420.90')
    expect(amounts.ajUsd).toBe('589.25')
    expect(amounts.totalCurrency).toBe('11785.10')
    expect(amounts.perPiece).toBe('1178.51')
  })

  it('prices assembly 212 with IVA 1, ISR 1 and AJ 1.4', () => {
    const amounts = assemblyServiceAmounts({
      costUsd: '212',
      ivaFactor: '1',
      isrAssembly: '1',
      ajAssembly: '1.4',
      sellRate: '20',
      quantity: '10',
      currency: 'MXN',
    })

    expect(amounts.taxUsd).toBe('212.00')
    expect(amounts.ajUsd).toBe('296.80')
    expect(amounts.totalCurrency).toBe('5936.00')
    expect(amounts.perPiece).toBe('593.60')
  })
})

describe('withDigikeyInPreview', () => {
  it('replaces the components line with Mouser plus added Digikey rows', () => {
    const preview = {
      persisted: false,
      locale: 'es',
      issuedOn: '2026-12-08',
      city: null,
      projectName: null,
      companyName: null,
      attentionTo: null,
      requestedByName: null,
      requestedByEmail: null,
      paymentTerms: 'net_30',
      notes: null,
      addVat: true,
      showVatBreakdown: false,
      rows: [
        { position: 1, kind: 'components', cardId: null, description: 'Componentes', quantity: '10', unitPrice: '10.0000', lineTotal: '100.00' },
        { position: 2, kind: 'assembly', cardId: null, description: 'Ensamble', quantity: '1', unitPrice: '200.0000', lineTotal: '200.00' },
      ],
      subtotal: '300.00',
      vatAmount: '0.00',
      total: '300.00',
      signedByName: null,
      signedByEmail: null,
      signedAt: null,
      issuer: { legalName: 'AJ', address: 'Zapopan', phone: '33', email: 'a@b.c' },
    } satisfies QuotePreview

    const next = withDigikeyInPreview(preview, {
      addVat: false,
      isrComponents: '1',
      dhlComponentsUsd: '0.0875',
      ajComponents: '1.12',
      ajDigikey: '1.18',
      usdSellRate: '20',
      quantity: 10,
      cards: [{ components: { mouserUsd: '175.01', digikey: [{ digikeyUsd: '34' }] } }],
    }, 'MXN')

    expect(next.rows[0]?.lineTotal).toBe('4724.69')
    expect(next.rows[0]?.unitPrice).toBe('472.4689')
    expect(next.rows[1]?.lineTotal).toBe('200.00')
    expect(next.total).toBe('4924.69')
  })

  it('skips cards that do not charge components when matching components rows', () => {
    const preview = {
      persisted: false, locale: 'es', issuedOn: '2026-12-08', city: null, projectName: null, companyName: null,
      attentionTo: null, requestedByName: null, requestedByEmail: null, paymentTerms: 'net_30', notes: null,
      addVat: true, showVatBreakdown: false,
      rows: [
        { position: 1, kind: 'assembly', cardId: null, description: 'Ensamble T1', quantity: '1', unitPrice: '200.0000', lineTotal: '200.00' },
        { position: 2, kind: 'components', cardId: null, description: 'Componentes T2', quantity: '10', unitPrice: '10.0000', lineTotal: '100.00' },
      ],
      subtotal: '300.00', vatAmount: '0.00', total: '300.00', signedByName: null, signedByEmail: null, signedAt: null,
      issuer: { legalName: 'AJ', address: 'Zapopan', phone: '33', email: 'a@b.c' },
    } satisfies QuotePreview

    const next = withDigikeyInPreview(preview, {
      addVat: false, isrComponents: '1', dhlComponentsUsd: '0.0875', ajComponents: '1.12', ajDigikey: '1.18',
      usdSellRate: '20', quantity: 10,
      cards: [
        { includeComponents: false, components: { mouserUsd: '999', digikey: [] } },
        { components: { mouserUsd: '175.01', digikey: [{ digikeyUsd: '34' }] } },
      ],
    }, 'MXN')

    expect(next.rows[1]?.lineTotal).toBe('4724.69')
    expect(next.rows[0]?.lineTotal).toBe('200.00')
  })
})
