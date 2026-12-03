import type { Currency } from '@/features/clients/domain/client'
import { defaultPricingProfile, type PricingProfile } from '@/features/clients/domain/pricing-profile'
import { trimTrailingZeros } from '@/features/quotes/domain/money'

export type { PricingProfile }
export { defaultPricingProfile }

export const PAYMENT_TERMS = ['cash', 'net_30', 'net_60', 'net_90'] as const
export type PaymentTerms = (typeof PAYMENT_TERMS)[number]

export const EXCHANGE_RATE_SOURCES = ['frankfurter', 'manual'] as const
export type ExchangeRateSource = (typeof EXCHANGE_RATE_SOURCES)[number]

export const CALC_SECTIONS = ['components', 'pcb', 'assembly'] as const
export type CalcSection = (typeof CALC_SECTIONS)[number]

export const ITEM_SOURCES = ['manual', 'calc'] as const
export type ItemSource = (typeof ITEM_SOURCES)[number]

/** Spanish phrases stored on the quote. The API builds line descriptions around them. */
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

export function ajComponentsFor(
  terms: PaymentTerms,
  profile: Pick<PricingProfile, 'ajComponentsCash' | 'ajComponents30' | 'ajComponents60' | 'ajComponents90'>,
): string {
  switch (terms) {
    case 'cash':
      return trimTrailingZeros(profile.ajComponentsCash)
    case 'net_30':
      return trimTrailingZeros(profile.ajComponents30)
    case 'net_60':
      return trimTrailingZeros(profile.ajComponents60)
    case 'net_90':
      return trimTrailingZeros(profile.ajComponents90)
  }
}

export function paymentTermsFromDays(days: number | null | undefined): PaymentTerms {
  if (days === 30) {
    return 'net_30'
  }

  if (days === 60) {
    return 'net_60'
  }

  if (days === 90) {
    return 'net_90'
  }

  return 'cash'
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

  if (Number.isNaN(date.getTime())) {
    return ''
  }

  return mexicoCityToday(date)
}

export interface DigikeyFormRow {
  key: string
  digikeyUsd: string
}

export interface AssemblyFormValues {
  /** Shown on the form. The quotes API has no column for it. */
  quoteDate: string
  quantity: string
  usdSellRate: string
  usdBuyRate: string
  exchangeRateSource: ExchangeRateSource
  exchangeRateDate: string
  paymentTerms: PaymentTerms
  showVatLegend: boolean
  ivaFactor: string
  isrFactor: string
  dhlUsd: string
  ajComponents: string
  ajDigikey: string
  ajPcb: string
  ajAssembly: string
  releaseFactor: string
  includeComponents: boolean
  includePcb: boolean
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

export function emptyAssemblyForm(now = new Date()): AssemblyFormValues {
  const defaults = defaultPricingProfile()

  return {
    quoteDate: mexicoCityToday(now),
    quantity: '1',
    usdSellRate: '',
    usdBuyRate: '',
    exchangeRateSource: 'manual',
    exchangeRateDate: '',
    paymentTerms: 'cash',
    showVatLegend: false,
    ivaFactor: trimTrailingZeros(defaults.ivaFactor),
    isrFactor: trimTrailingZeros(defaults.isrFactor),
    dhlUsd: trimTrailingZeros(defaults.dhlUsd),
    ajComponents: trimTrailingZeros(defaults.ajComponentsCash),
    ajDigikey: trimTrailingZeros(defaults.ajDigikey),
    ajPcb: trimTrailingZeros(defaults.ajPcb),
    ajAssembly: trimTrailingZeros(defaults.ajAssembly),
    releaseFactor: trimTrailingZeros(defaults.releaseFactor),
    includeComponents: true,
    includePcb: true,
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

export function applyProfileFactors(form: AssemblyFormValues, profile: PricingProfile): AssemblyFormValues {
  return {
    ...form,
    ivaFactor: trimTrailingZeros(profile.ivaFactor),
    isrFactor: trimTrailingZeros(profile.isrFactor),
    dhlUsd: trimTrailingZeros(profile.dhlUsd),
    ajComponents: ajComponentsFor(form.paymentTerms, profile),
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
  taxUsd: string
  ajUsd: string
}

export interface AssemblySectionMoney {
  totalUsd: string
  totalCurrency: string
  perPiece: string
  chargedCurrency: string
}

export interface AssemblyResource {
  quantity: number
  usdSellRate: string
  usdBuyRate: string
  exchangeRateSource: ExchangeRateSource
  exchangeRateDate: string | null
  paymentTerms: PaymentTerms
  showVatLegend: boolean
  factors: {
    ivaFactor: string
    isrFactor: string
    dhlUsd: string
    ajComponents: string
    ajDigikey: string
    ajPcb: string
    ajAssembly: string
    releaseFactor: string
  }
  components: AssemblySectionMoney & {
    included: boolean
    excelName: string | null
    mpnCount: number | null
    unavailableCount: number | null
    leadTime: string | null
    mouserUsd: string
    mouserIvaUsd: string
    mouserAjUsd: string
    digikey: DigikeyResult[]
  }
  pcb: AssemblySectionMoney & {
    included: boolean
    name: string | null
    layers: string | null
    size: string | null
    color: string | null
    leadTime: string | null
    imageFilename: string | null
    purchaseUsd: string
    shippingUsd: string
    taxUsd: string
    releaseUsd: string
    ajUsd: string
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

export interface AssemblyInput {
  quantity: number
  usdSellRate: string
  usdBuyRate: string | null
  exchangeRateSource: ExchangeRateSource
  exchangeRateDate: string | null
  paymentTerms: PaymentTerms
  showVatLegend: boolean
  ivaFactor: string
  isrFactor: string
  dhlUsd: string
  ajComponents: string
  ajDigikey: string
  ajPcb: string
  ajAssembly: string
  releaseFactor: string
  includeComponents: boolean
  includePcb: boolean
  components: {
    excelName: string | null
    mpnCount: number | null
    unavailableCount: number | null
    leadTime: string | null
    mouserUsd: string
    digikey: { digikeyUsd: string }[]
  }
  pcb: {
    name: string | null
    layers: string | null
    size: string | null
    color: string | null
    leadTime: string | null
    imageFilename: string | null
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

export interface CalcPreviewLine {
  description: string
  quantity: string
  unitPrice: string
  lineTotal: string
  source: ItemSource
  calcSection: CalcSection | null
}

export interface AssemblyCalculation {
  currency: Currency
  assembly: AssemblyResource
  lines: CalcPreviewLine[]
  subtotal: string
  vatAmount: string
  total: string
}

export interface CalculateAssemblyBody {
  currency: Currency
  clientLegalName?: string | null
  assembly: AssemblyInput
}

export function newDigikeyRow(): DigikeyFormRow {
  return { key: crypto.randomUUID(), digikeyUsd: '' }
}

export function assemblyFromResource(resource: AssemblyResource, quoteDate: string): AssemblyFormValues {
  return {
    quoteDate,
    quantity: String(resource.quantity),
    usdSellRate: trimTrailingZeros(resource.usdSellRate),
    usdBuyRate: trimTrailingZeros(resource.usdBuyRate),
    exchangeRateSource: resource.exchangeRateSource,
    exchangeRateDate: resource.exchangeRateDate ?? '',
    paymentTerms: resource.paymentTerms,
    showVatLegend: resource.showVatLegend,
    ivaFactor: trimTrailingZeros(resource.factors.ivaFactor),
    isrFactor: trimTrailingZeros(resource.factors.isrFactor),
    dhlUsd: trimTrailingZeros(resource.factors.dhlUsd),
    ajComponents: trimTrailingZeros(resource.factors.ajComponents),
    ajDigikey: trimTrailingZeros(resource.factors.ajDigikey),
    ajPcb: trimTrailingZeros(resource.factors.ajPcb),
    ajAssembly: trimTrailingZeros(resource.factors.ajAssembly),
    releaseFactor: trimTrailingZeros(resource.factors.releaseFactor),
    includeComponents: resource.components.included,
    includePcb: resource.pcb.included,
    components: {
      excelName: resource.components.excelName ?? '',
      mpnCount: resource.components.mpnCount == null ? '' : String(resource.components.mpnCount),
      unavailableCount:
        resource.components.unavailableCount == null ? '' : String(resource.components.unavailableCount),
      leadTime: resource.components.leadTime ?? '',
      mouserUsd: trimTrailingZeros(resource.components.mouserUsd),
      digikey: resource.components.digikey.map((row) => ({
        key: crypto.randomUUID(),
        digikeyUsd: trimTrailingZeros(row.digikeyUsd),
      })),
    },
    pcb: {
      name: resource.pcb.name ?? '',
      layers: resource.pcb.layers ?? '',
      size: resource.pcb.size ?? '',
      color: resource.pcb.color ?? '',
      leadTime: resource.pcb.leadTime ?? '',
      imageFilename: resource.pcb.imageFilename ?? '',
      purchaseUsd: trimTrailingZeros(resource.pcb.purchaseUsd),
      shippingUsd: trimTrailingZeros(resource.pcb.shippingUsd),
    },
    assemblyService: {
      name: resource.assemblyService.name ?? '',
      layers: resource.assemblyService.layers ?? '',
      mpn: resource.assemblyService.mpn == null ? '' : String(resource.assemblyService.mpn),
      smt: resource.assemblyService.smt == null ? '' : String(resource.assemblyService.smt),
      th: resource.assemblyService.th == null ? '' : String(resource.assemblyService.th),
      leadTime: resource.assemblyService.leadTime ?? '',
      costUsd: trimTrailingZeros(resource.assemblyService.costUsd),
    },
  }
}
