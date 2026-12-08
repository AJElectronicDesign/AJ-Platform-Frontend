import type { Currency } from '@/features/clients/domain/client'
import { defaultPricingProfile, type PricingProfile } from '@/features/clients/domain/pricing-profile'
import { trimTrailingZeros } from '@/features/quotes/domain/money'
import type { QuotePreview } from '@/features/quotes/domain/preview'

export type { PricingProfile }
export { defaultPricingProfile }

export const PAYMENT_TERMS = ['net_30', 'net_60', 'net_90', 'net_120'] as const
export type PaymentTerms = (typeof PAYMENT_TERMS)[number]

export const EXCHANGE_RATE_SOURCES = ['frankfurter', 'manual'] as const
export type ExchangeRateSource = (typeof EXCHANGE_RATE_SOURCES)[number]

export const CALC_SECTIONS = ['components', 'pcb', 'assembly'] as const
export type CalcSection = (typeof CALC_SECTIONS)[number]

export const ITEM_SOURCES = ['manual', 'calc'] as const
export type ItemSource = (typeof ITEM_SOURCES)[number]

export const PCB_LAYER_VALUES = ['2 capas', '4 capas', '6 capas', '8 capas', '10 capas'] as const
export const ASSEMBLY_LAYER_VALUES = ['1 capa', '2 capas'] as const
export const PCB_COLOR_VALUES = ['Verde', 'Morado', 'Rojo', 'Amarillo', 'Azul', 'Blanco', 'Negro'] as const

export function isPaymentTerms(value: string): value is PaymentTerms {
  return (PAYMENT_TERMS as readonly string[]).includes(value)
}

export function isExchangeRateSource(value: string): value is ExchangeRateSource {
  return (EXCHANGE_RATE_SOURCES as readonly string[]).includes(value)
}

export function isCalcSection(value: string): value is CalcSection {
  return (CALC_SECTIONS as readonly string[]).includes(value)
}

export function isItemSource(value: string): value is ItemSource {
  return (ITEM_SOURCES as readonly string[]).includes(value)
}

/** 30/60/90/120 only. Anything else, including 0, is not a term. */
export function paymentTermsFromDays(days: number | null | undefined): PaymentTerms | null {
  if (days === 30) return 'net_30'
  if (days === 60) return 'net_60'
  if (days === 90) return 'net_90'
  if (days === 120) return 'net_120'
  return null
}

export function ajComponentsFor(
  terms: PaymentTerms,
  profile: Pick<PricingProfile, 'ajComponents30' | 'ajComponents60' | 'ajComponents90' | 'ajComponents120'>,
): string {
  switch (terms) {
    case 'net_30':
      return trimTrailingZeros(profile.ajComponents30)
    case 'net_60':
      return trimTrailingZeros(profile.ajComponents60)
    case 'net_90':
      return trimTrailingZeros(profile.ajComponents90)
    case 'net_120':
      return trimTrailingZeros(profile.ajComponents120)
  }
}

export function mexicoCityToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Mexico_City',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

export function mexicoCityDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return mexicoCityToday(date)
}

export interface DigikeyFormRow {
  key: string
  digikeyUsd: string
  taxesEuaUsd: string
}

export interface CardFormValues {
  key: string
  serverId: string | null
  name: string
  components: {
    excelName: string
    mpnCount: string
    unavailableCount: string
    leadTime: string
    mouserUsd: string
    digikey: DigikeyFormRow[]
  }
  pcb: {
    name: string
    layers: string
    size: string
    color: string
    leadTime: string
    imageFilename: string
    hasImage: boolean
    purchaseUsd: string
    shippingUsd: string
  }
  assemblyService: {
    name: string
    layers: string
    mpn: string
    smt: string
    th: string
    leadTime: string
    costUsd: string
  }
}

export interface AssemblyFormValues {
  issuedOn: string
  quantity: string
  usdSellRate: string
  usdBuyRate: string
  exchangeRateSource: ExchangeRateSource
  exchangeRateDate: string
  paymentTerms: PaymentTerms | ''
  addVat: boolean
  includeComponents: boolean
  includePcb: boolean
  isrComponents: string
  dhlComponentsUsd: string
  isrPcb: string
  dhlPcbUsd: string
  isrAssembly: string
  dhlAssemblyUsd: string
  ajComponents: string
  ajDigikey: string
  ajPcb: string
  ajAssembly: string
  releaseFactor: string
  cards: CardFormValues[]
}

export function newDigikeyRow(): DigikeyFormRow {
  return { key: crypto.randomUUID(), digikeyUsd: '', taxesEuaUsd: '' }
}

export function emptyCard(name: string): CardFormValues {
  return {
    key: crypto.randomUUID(),
    serverId: null,
    name,
    components: {
      excelName: '',
      mpnCount: '',
      unavailableCount: '',
      leadTime: '',
      mouserUsd: '',
      digikey: [],
    },
    pcb: {
      name: '',
      layers: '',
      size: '',
      color: '',
      leadTime: '',
      imageFilename: '',
      hasImage: false,
      purchaseUsd: '',
      shippingUsd: '',
    },
    assemblyService: {
      name: '',
      layers: '',
      mpn: '',
      smt: '',
      th: '',
      leadTime: '',
      costUsd: '',
    },
  }
}

export function emptyAssemblyForm(now = new Date()): AssemblyFormValues {
  const defaults = defaultPricingProfile()
  return {
    issuedOn: mexicoCityToday(now),
    quantity: '1',
    usdSellRate: '',
    usdBuyRate: '',
    exchangeRateSource: 'manual',
    exchangeRateDate: '',
    paymentTerms: '',
    addVat: true,
    includeComponents: true,
    includePcb: true,
    isrComponents: trimTrailingZeros(defaults.isrFactor),
    dhlComponentsUsd: trimTrailingZeros(defaults.dhlUsd),
    isrPcb: trimTrailingZeros(defaults.isrFactor),
    dhlPcbUsd: trimTrailingZeros(defaults.dhlUsd),
    isrAssembly: trimTrailingZeros(defaults.isrFactor),
    dhlAssemblyUsd: '0',
    ajComponents: trimTrailingZeros(defaults.ajComponents30),
    ajDigikey: trimTrailingZeros(defaults.ajDigikey),
    ajPcb: trimTrailingZeros(defaults.ajPcb),
    ajAssembly: trimTrailingZeros(defaults.ajAssembly),
    releaseFactor: trimTrailingZeros(defaults.releaseFactor),
    cards: [emptyCard('')],
  }
}

export function applyProfileFactors(form: AssemblyFormValues, profile: PricingProfile): AssemblyFormValues {
  const terms = isPaymentTerms(form.paymentTerms) ? form.paymentTerms : null
  return {
    ...form,
    isrComponents: trimTrailingZeros(profile.isrFactor),
    isrPcb: trimTrailingZeros(profile.isrFactor),
    isrAssembly: trimTrailingZeros(profile.isrFactor),
    dhlComponentsUsd: trimTrailingZeros(profile.dhlUsd),
    dhlPcbUsd: trimTrailingZeros(profile.dhlUsd),
    ajComponents: terms ? ajComponentsFor(terms, profile) : form.ajComponents,
    ajDigikey: trimTrailingZeros(profile.ajDigikey),
    ajPcb: trimTrailingZeros(profile.ajPcb),
    ajAssembly: trimTrailingZeros(profile.ajAssembly),
    releaseFactor: trimTrailingZeros(profile.releaseFactor),
  }
}

export interface UsdMxnRate {
  rate: string
  date: string
  source: 'frankfurter'
  cached: boolean
}

export function applySellRate(
  form: AssemblyFormValues,
  sell: string,
  source: ExchangeRateSource,
  date: string,
  followBuy: boolean,
): AssemblyFormValues {
  return {
    ...form,
    usdSellRate: sell,
    usdBuyRate: followBuy ? sell : form.usdBuyRate,
    exchangeRateSource: source,
    exchangeRateDate: source === 'frankfurter' ? date : '',
  }
}

export interface DigikeyResult {
  digikeyUsd: string
  taxesEuaUsd: string
  baseUsd: string
  ajUsd: string
}

export interface CardResource {
  id: string
  position: number
  name: string
  components: {
    excelName: string | null
    mpnCount: number | null
    unavailableCount: number | null
    leadTime: string | null
    mouserUsd: string
    mouserIvaUsd: string
    mouserAjUsd: string
    digikey: DigikeyResult[]
    totalUsd: string
    totalCurrency: string
    perPiece: string
    chargedCurrency: string
  }
  pcb: {
    name: string | null
    layers: string | null
    size: string | null
    color: string | null
    leadTime: string | null
    hasImage: boolean
    purchaseUsd: string
    shippingUsd: string
    taxUsd: string
    releaseUsd: string
    totalUsd: string
    ajUsd: string
    totalCurrency: string
    perPiece: string
    chargedCurrency: string
  }
  assemblyService: {
    name: string | null
    layers: string | null
    mpn: number | null
    smt: number | null
    th: number | null
    leadTime: string | null
    costUsd: string
    taxUsd: string
    ajUsd: string
    totalCurrency: string
    perPiece: string
    chargedCurrency: string
  }
}

export interface AssemblyResource {
  quantity: number
  usdSellRate: string
  usdBuyRate: string
  exchangeRateSource: ExchangeRateSource
  exchangeRateDate: string | null
  paymentTerms: PaymentTerms
  addVat: boolean
  includeComponents: boolean
  includePcb: boolean
  ivaFactor: string
  issuedOn: string
  factors: {
    isrComponents: string
    dhlComponentsUsd: string
    isrPcb: string
    dhlPcbUsd: string
    isrAssembly: string
    dhlAssemblyUsd: string
    ajComponents: string
    ajDigikey: string
    ajPcb: string
    ajAssembly: string
    releaseFactor: string
  }
  cards: CardResource[]
}

export interface AssemblyCardInput {
  name: string
  components: {
    excelName: string | null
    mpnCount: number | null
    unavailableCount: number | null
    leadTime: string | null
    mouserUsd: string
    digikey: { digikeyUsd: string; taxesEuaUsd: string }[]
  }
  pcb: {
    name: string | null
    layers: string | null
    size: string | null
    color: string | null
    leadTime: string | null
    purchaseUsd: string
    shippingUsd: string
  }
  assemblyService: {
    name: string | null
    layers: string | null
    mpn: number | null
    smt: number | null
    th: number | null
    leadTime: string | null
    costUsd: string
  }
}

export interface AssemblyInput {
  quantity: number
  usdSellRate: string
  usdBuyRate: string | null
  exchangeRateSource: ExchangeRateSource
  exchangeRateDate: string | null
  paymentTerms: PaymentTerms
  addVat: boolean
  includeComponents: boolean
  includePcb: boolean
  issuedOn: string | null
  isrComponents: string
  dhlComponentsUsd: string
  isrPcb: string
  dhlPcbUsd: string
  isrAssembly: string
  dhlAssemblyUsd: string
  ajComponents: string
  ajDigikey: string
  ajPcb: string
  ajAssembly: string
  releaseFactor: string
  cards: AssemblyCardInput[]
}

export interface CalcPreviewLine {
  description: string
  quantity: string
  unitPrice: string
  lineTotal: string
  source: ItemSource
  calcSection: CalcSection | null
  cardId?: string | null
}

export interface AssemblyCalculation {
  currency: Currency
  assembly: AssemblyResource
  lines: CalcPreviewLine[]
  preview: QuotePreview | null
  subtotal: string
  vatAmount: string
  total: string
}

export interface CalculateAssemblyBody {
  currency: Currency
  locale?: 'es' | 'en'
  clientLegalName?: string | null
  assembly: AssemblyInput
}

export function assemblyFromResource(resource: AssemblyResource): AssemblyFormValues {
  return {
    issuedOn: resource.issuedOn,
    quantity: String(resource.quantity),
    usdSellRate: trimTrailingZeros(resource.usdSellRate),
    usdBuyRate: trimTrailingZeros(resource.usdBuyRate),
    exchangeRateSource: resource.exchangeRateSource,
    exchangeRateDate: resource.exchangeRateDate ?? '',
    paymentTerms: resource.paymentTerms,
    addVat: resource.addVat,
    includeComponents: resource.includeComponents,
    includePcb: resource.includePcb,
    isrComponents: trimTrailingZeros(resource.factors.isrComponents),
    dhlComponentsUsd: trimTrailingZeros(resource.factors.dhlComponentsUsd),
    isrPcb: trimTrailingZeros(resource.factors.isrPcb),
    dhlPcbUsd: trimTrailingZeros(resource.factors.dhlPcbUsd),
    isrAssembly: trimTrailingZeros(resource.factors.isrAssembly),
    dhlAssemblyUsd: trimTrailingZeros(resource.factors.dhlAssemblyUsd),
    ajComponents: trimTrailingZeros(resource.factors.ajComponents),
    ajDigikey: trimTrailingZeros(resource.factors.ajDigikey),
    ajPcb: trimTrailingZeros(resource.factors.ajPcb),
    ajAssembly: trimTrailingZeros(resource.factors.ajAssembly),
    releaseFactor: trimTrailingZeros(resource.factors.releaseFactor),
    cards: resource.cards.map((card) => ({
      key: card.id,
      serverId: card.id,
      name: card.name,
      components: {
        excelName: card.components.excelName ?? '',
        mpnCount: card.components.mpnCount == null ? '' : String(card.components.mpnCount),
        unavailableCount:
          card.components.unavailableCount == null ? '' : String(card.components.unavailableCount),
        leadTime: card.components.leadTime ?? '',
        mouserUsd: trimTrailingZeros(card.components.mouserUsd),
        digikey: card.components.digikey.map((row) => ({
          key: crypto.randomUUID(),
          digikeyUsd: trimTrailingZeros(row.digikeyUsd),
          taxesEuaUsd: trimTrailingZeros(row.taxesEuaUsd),
        })),
      },
      pcb: {
        name: card.pcb.name ?? '',
        layers: card.pcb.layers ?? '',
        size: card.pcb.size ?? '',
        color: card.pcb.color ?? '',
        leadTime: card.pcb.leadTime ?? '',
        imageFilename: '',
        hasImage: card.pcb.hasImage,
        purchaseUsd: trimTrailingZeros(card.pcb.purchaseUsd),
        shippingUsd: trimTrailingZeros(card.pcb.shippingUsd),
      },
      assemblyService: {
        name: card.assemblyService.name ?? '',
        layers: card.assemblyService.layers ?? '',
        mpn: card.assemblyService.mpn == null ? '' : String(card.assemblyService.mpn),
        smt: card.assemblyService.smt == null ? '' : String(card.assemblyService.smt),
        th: card.assemblyService.th == null ? '' : String(card.assemblyService.th),
        leadTime: card.assemblyService.leadTime ?? '',
        costUsd: trimTrailingZeros(card.assemblyService.costUsd),
      },
    })),
  }
}
