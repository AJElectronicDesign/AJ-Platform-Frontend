import type { Currency } from '@/features/clients/domain/client'
import { defaultPricingProfile, type PricingProfile } from '@/features/clients/domain/pricing-profile'
import { formatEntryDecimal } from '@/features/quotes/domain/money'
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
      return formatEntryDecimal(profile.ajComponents30)
    case 'net_60':
      return formatEntryDecimal(profile.ajComponents60)
    case 'net_90':
      return formatEntryDecimal(profile.ajComponents90)
    case 'net_120':
      return formatEntryDecimal(profile.ajComponents120)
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
}

export interface CardFormValues {
  key: string
  serverId: string | null
  name: string
  /** Parts charged for this card. A card needs at least one. */
  includeComponents: boolean
  includePcb: boolean
  includeAssembly: boolean
  components: {
    excelName: string
    mpnCount: string
    unavailableCount: string
    leadTime: string
    mouserUsd: string
    pendingDigikeyUsd: string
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
  /** Currency the costs are captured in. */
  captureCurrency: Currency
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
  return { key: crypto.randomUUID(), digikeyUsd: '' }
}

export function emptyCard(name: string): CardFormValues {
  return {
    key: crypto.randomUUID(),
    serverId: null,
    name,
    includeComponents: true,
    includePcb: true,
    includeAssembly: true,
    components: {
      excelName: '',
      mpnCount: '',
      unavailableCount: '',
      leadTime: '',
      mouserUsd: '',
      pendingDigikeyUsd: '',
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
    captureCurrency: 'USD',
    usdSellRate: '',
    usdBuyRate: '',
    exchangeRateSource: 'manual',
    exchangeRateDate: '',
    paymentTerms: '',
    addVat: true,
    includeComponents: true,
    includePcb: true,
    isrComponents: formatEntryDecimal(defaults.isrFactor),
    dhlComponentsUsd: formatEntryDecimal(defaults.dhlUsd),
    isrPcb: formatEntryDecimal(defaults.isrFactor),
    dhlPcbUsd: formatEntryDecimal(defaults.dhlUsd),
    isrAssembly: formatEntryDecimal(defaults.isrFactor),
    dhlAssemblyUsd: '0',
    ajComponents: formatEntryDecimal(defaults.ajComponents30),
    ajDigikey: formatEntryDecimal(defaults.ajDigikey),
    ajPcb: formatEntryDecimal(defaults.ajPcb),
    ajAssembly: formatEntryDecimal(defaults.ajAssembly),
    releaseFactor: formatEntryDecimal(defaults.releaseFactor),
    cards: [emptyCard('')],
  }
}

export function applyProfileFactors(form: AssemblyFormValues, profile: PricingProfile): AssemblyFormValues {
  const terms = isPaymentTerms(form.paymentTerms) ? form.paymentTerms : null
  return {
    ...form,
    isrComponents: formatEntryDecimal(profile.isrFactor),
    isrPcb: formatEntryDecimal(profile.isrFactor),
    isrAssembly: formatEntryDecimal(profile.isrFactor),
    dhlComponentsUsd: formatEntryDecimal(profile.dhlUsd),
    dhlPcbUsd: formatEntryDecimal(profile.dhlUsd),
    ajComponents: terms ? ajComponentsFor(terms, profile) : form.ajComponents,
    ajDigikey: formatEntryDecimal(profile.ajDigikey),
    ajPcb: formatEntryDecimal(profile.ajPcb),
    ajAssembly: formatEntryDecimal(profile.ajAssembly),
    releaseFactor: formatEntryDecimal(profile.releaseFactor),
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
    usdSellRate: sell ? formatEntryDecimal(sell) : sell,
    usdBuyRate: followBuy ? (sell ? formatEntryDecimal(sell) : sell) : form.usdBuyRate,
    exchangeRateSource: source,
    exchangeRateDate: source === 'frankfurter' ? date : '',
  }
}

export interface DigikeyResult {
  digikeyUsd: string
  baseUsd: string
  ajUsd: string
}

export interface CardResource {
  id: string
  position: number
  name: string
  includeComponents: boolean
  includePcb: boolean
  includeAssembly: boolean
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
  captureCurrency: Currency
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
  /** Quote-level PCB image at `GET /quotes/:id/assembly/image`. Absent on older responses. */
  hasImage: boolean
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
  includeComponents: boolean
  includePcb: boolean
  includeAssembly: boolean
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
  captureCurrency: Currency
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
    captureCurrency: resource.captureCurrency,
    usdSellRate: formatEntryDecimal(resource.usdSellRate),
    usdBuyRate: formatEntryDecimal(resource.usdBuyRate),
    exchangeRateSource: resource.exchangeRateSource,
    exchangeRateDate: resource.exchangeRateDate ?? '',
    paymentTerms: resource.paymentTerms,
    addVat: resource.addVat,
    includeComponents: resource.includeComponents,
    includePcb: resource.includePcb,
    isrComponents: formatEntryDecimal(resource.factors.isrComponents),
    dhlComponentsUsd: formatEntryDecimal(resource.factors.dhlComponentsUsd),
    isrPcb: formatEntryDecimal(resource.factors.isrPcb),
    dhlPcbUsd: formatEntryDecimal(resource.factors.dhlPcbUsd),
    isrAssembly: formatEntryDecimal(resource.factors.isrAssembly),
    dhlAssemblyUsd: formatEntryDecimal(resource.factors.dhlAssemblyUsd),
    ajComponents: formatEntryDecimal(resource.factors.ajComponents),
    ajDigikey: formatEntryDecimal(resource.factors.ajDigikey),
    ajPcb: formatEntryDecimal(resource.factors.ajPcb),
    ajAssembly: formatEntryDecimal(resource.factors.ajAssembly),
    releaseFactor: formatEntryDecimal(resource.factors.releaseFactor),
    cards: resource.cards.map((card) => ({
      key: card.id,
      serverId: card.id,
      name: card.name,
      includeComponents: card.includeComponents,
      includePcb: card.includePcb,
      includeAssembly: card.includeAssembly,
      components: {
        excelName: card.components.excelName ?? '',
        mpnCount: card.components.mpnCount == null ? '' : String(card.components.mpnCount),
        unavailableCount:
          card.components.unavailableCount == null ? '' : String(card.components.unavailableCount),
        leadTime: card.components.leadTime ?? '',
        mouserUsd: formatEntryDecimal(card.components.mouserUsd),
        pendingDigikeyUsd: '',
        digikey: card.components.digikey.map((row) => ({
          key: crypto.randomUUID(),
          digikeyUsd: formatEntryDecimal(row.digikeyUsd),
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
        purchaseUsd: formatEntryDecimal(card.pcb.purchaseUsd),
        shippingUsd: formatEntryDecimal(card.pcb.shippingUsd),
      },
      assemblyService: {
        name: card.assemblyService.name ?? '',
        layers: card.assemblyService.layers ?? '',
        mpn: card.assemblyService.mpn == null ? '' : String(card.assemblyService.mpn),
        smt: card.assemblyService.smt == null ? '' : String(card.assemblyService.smt),
        th: card.assemblyService.th == null ? '' : String(card.assemblyService.th),
        leadTime: card.assemblyService.leadTime ?? '',
        costUsd: formatEntryDecimal(card.assemblyService.costUsd),
      },
    })),
  }
}

/** True when the card still charges at least one part. */
export function cardHasParts(card: Pick<CardFormValues, 'includeComponents' | 'includePcb' | 'includeAssembly'>): boolean {
  return card.includeComponents || card.includePcb || card.includeAssembly
}

/**
 * Quote flags follow the cards: true while at least one card charges that part.
 * They decide which shared factors are required.
 */
export function withCardFlags(form: AssemblyFormValues, cards: CardFormValues[]): AssemblyFormValues {
  return {
    ...form,
    cards,
    includeComponents: cards.some((card) => card.includeComponents),
    includePcb: cards.some((card) => card.includePcb),
  }
}

export type CardPart = 'includeComponents' | 'includePcb' | 'includeAssembly'

/** "Agregar componentes", "Agregar PCB" and "Agregar ensamble" are checked while every card has that part. */
export function allCards(form: AssemblyFormValues, part: CardPart): boolean {
  return form.cards.length > 0 && form.cards.every((card) => card[part])
}

/** True when turning the part off would leave no card. */
export function emptiesCards(form: AssemblyFormValues, part: CardPart): boolean {
  return allCards(form, part) && form.cards.every((card) => !cardHasParts({ ...card, [part]: false }))
}

/**
 * The switches in "Datos de la cotización" apply to every card. A card left with
 * no part is removed; the change is ignored if no card would remain.
 */
export function applyPartToAllCards(form: AssemblyFormValues, part: CardPart, value: boolean): AssemblyFormValues {
  const cards = form.cards.map((card) => ({ ...card, [part]: value })).filter(cardHasParts)
  if (cards.length === 0) return form
  return withCardFlags(form, cards)
}
