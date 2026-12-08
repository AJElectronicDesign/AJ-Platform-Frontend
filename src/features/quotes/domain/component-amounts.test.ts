import { describe, expect, it } from 'vitest'
import { assemblyServiceAmounts, componentAmounts, pcbAmounts } from '@/features/quotes/domain/component-amounts'

describe('componentAmounts', () => {
  it('prices Mouser 100 with IVA 1.16 and AJ 1.10, then converts 10 pieces at 20', () => {
    const amounts = componentAmounts({
      mouserUsd: '100',
      ivaFactor: '1.16',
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

  it('adds the Digikey AJ from the contract example', () => {
    const amounts = componentAmounts({
      mouserUsd: '100',
      ivaFactor: '1.16',
      ajComponents: '1.10',
      ajDigikey: '1.10',
      dhlComponentsUsd: '35',
      digikey: [{ digikeyUsd: '100', taxesEuaUsd: '39' }],
      sellRate: '20',
      quantity: '10',
      currency: 'MXN',
    })

    expect(amounts.digikeyAjUsd).toEqual(['222.02'])
    expect(amounts.totalUsd).toBe('349.62')
    expect(amounts.totalCurrency).toBe('6992.40')
    expect(amounts.perPiece).toBe('699.24')
  })

  it('prices Mouser even when the exchange rate and quantity are blank', () => {
    const amounts = componentAmounts({
      mouserUsd: '100',
      ivaFactor: '1.16',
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
    expect(amounts.ajUsd).toBe('473.92')
    expect(amounts.totalCurrency).toBe('9478.40')
    expect(amounts.perPiece).toBe('947.84')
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
    expect(amounts.ajUsd).toBe('589.26')
    expect(amounts.totalCurrency).toBe('11785.20')
    expect(amounts.perPiece).toBe('1178.52')
  })
})
