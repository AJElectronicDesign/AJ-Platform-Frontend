import type { Currency } from '@/features/clients/domain/client'
import {
  assemblyFromResource,
  emptyAssemblyForm,
  mexicoCityToday,
  type AssemblyFormValues,
  type AssemblyInput,
  type AssemblyResource,
  type CalcSection,
  type ExchangeRateSource,
  type ItemSource,
} from '@/features/quotes/domain/assembly'
import type { LineQuoteInput, LineQuoteResource } from '@/features/quotes/domain/line-quote'
import { formatEntryDecimal, vatRateToPercent } from '@/features/quotes/domain/money'

export const QUOTE_TYPES = ['assemblies', 'projects', 'services_material'] as const
export type QuoteType = (typeof QUOTE_TYPES)[number]

export const QUOTE_STATUSES = ['draft', 'sent', 'accepted', 'rejected', 'expired'] as const
export type QuoteStatus = (typeof QUOTE_STATUSES)[number]

export const QUOTE_PAGE_SIZE = 10
export const QUOTE_MAX_ITEMS = 100
export const DEFAULT_ATTENTION_TO = 'Departamento de Compras'
export const DEFAULT_VAT_PERCENT = '16'

export interface QuoteClientSummary {
  id: string
  legalName: string
  tradeName: string | null
  rfc: string
  quotePrefix: string
}

/** Live user row. The quote property is null when that user id is null. `name` is null when the user row is gone. */
export interface QuoteActor {
  id: string
  name: string | null
}

export interface QuoteItem {
  id: string
  position: number
  description: string
  quantity: string
  unitPrice: string
  lineTotal: string
  source: ItemSource
  calcSection: CalcSection | null
}

export interface Quote {
  id: string
  clientId: string
  folio: string
  type: QuoteType
  status: QuoteStatus
  projectName: string | null
  requestedByContactId: string | null
  requestedByName: string | null
  requestedByEmail: string | null
  attentionTo: string
  currency: Currency
  exchangeRate: string | null
  deliveryTime: string | null
  validUntil: string | null
  includeVat: boolean
  vatRate: string
  subtotal: string
  vatAmount: string
  total: string
  sentAt: string | null
  sentByUserId: string | null
  sentBy: QuoteActor | null
  acceptedAt: string | null
  acceptedByUserId: string | null
  acceptedBy: QuoteActor | null
  rejectedAt: string | null
  rejectedByUserId: string | null
  rejectedBy: QuoteActor | null
  createdByUserId: string | null
  createdBy: QuoteActor | null
  updatedByUserId: string | null
  updatedBy: QuoteActor | null
  createdAt: string
  updatedAt: string
  version: string
  /** Delivery order created with accept. Null until the quote is accepted. */
  deliveryOrderId: string | null
  /** Order number once the delivery order exists. */
  deliveryOrderNumber: string | null
  client: QuoteClientSummary
}

export interface QuoteDetail extends Quote {
  notes: string | null
  items: QuoteItem[]
  /** Null when the quote was not priced with the assembly calculator. */
  assembly: AssemblyResource | null
  /** Null when the quote is not Servicio/Material or Proyecto. */
  lineQuote: LineQuoteResource | null
}

export interface QuoteList {
  items: Quote[]
  page: number
  pageSize: number
  total: number
}

export interface ListQuotesQuery {
  q?: string
  status?: QuoteStatus
  clientId?: string
  type?: QuoteType
  page: number
  pageSize: number
}

export interface QuoteItemInput {
  description: string
  quantity: string
  unitPrice: string
}

export interface CreateQuotePayload {
  clientId: string
  type: QuoteType
  projectName?: string | null
  requestedByContactId?: string | null
  requestedByName?: string | null
  requestedByEmail?: string | null
  attentionTo: string
  currency: Currency
  exchangeRate?: string | null
  deliveryTime?: string | null
  validUntil?: string | null
  notes?: string | null
  includeVat?: boolean
  vatRate?: string
  items?: QuoteItemInput[]
  /** Sent only for type `assemblies`. The server prices these lines and prepends them. */
  assembly?: AssemblyInput
  /** Sent for `services_material` and `projects`. Not together with `assembly`. */
  lineQuote?: LineQuoteInput
}

export interface PatchQuotePayload {
  type: QuoteType
  projectName: string | null
  requestedByContactId: string | null
  requestedByName?: string | null
  requestedByEmail?: string | null
  attentionTo: string
  currency: Currency
  exchangeRate: string | null
  deliveryTime?: string | null
  validUntil: string | null
  notes: string | null
  includeVat?: boolean
  vatRate?: string
  items?: QuoteItemInput[]
  /** Object replaces the calculator. Null removes it. Omit only when the field is left untouched. */
  assembly?: AssemblyInput | null
  /** Object replaces the calculator. Null removes it. Omit only when the field is left untouched. */
  lineQuote?: LineQuoteInput | null
  version: string
}

export interface QuoteTransitionPayload {
  version?: string
}

export interface AcceptQuotePayload {
  version?: string
  /** The client's purchase order number; it becomes the order number. */
  orderNumber: string
  clientPoNumber?: string | null
}

export interface QuoteLineForm {
  key: string
  lineId?: string | null
  description: string
  quantity: string
  /** Captured unit price, before IVA × ISR × AJ. */
  unitPrice: string
  /** Local file name. The image itself is uploaded after save, by line id. */
  imageName?: string
  hasImage?: boolean
  imageCleared?: boolean
}

export interface QuoteFormValues {
  clientId: string
  type: QuoteType | ''
  projectName: string
  requestedByContactId: string
  requestedByName: string
  requestedByEmail: string
  attentionTo: string
  currency: Currency | ''
  /** Line quotes: currency of the captured unit prices. Empty follows the quote currency. */
  captureCurrency: Currency | ''
  exchangeRate: string
  usdBuyRate: string
  exchangeRateSource: ExchangeRateSource
  exchangeRateDate: string
  issuedOn: string
  deliveryTime: string
  validUntil: string
  notes: string
  includeVat: boolean
  addVat: boolean
  isrFactor: string
  ajFactor: string
  vatPercent: string
  items: QuoteLineForm[]
  assembly: AssemblyFormValues
  assemblyImageName: string
  assemblyHasImage: boolean
  assemblyImageCleared: boolean
}

export function emptyQuoteForm(clientId = ''): QuoteFormValues {
  return {
    clientId,
    type: '',
    projectName: '',
    requestedByContactId: '',
    requestedByName: '',
    requestedByEmail: '',
    attentionTo: DEFAULT_ATTENTION_TO,
    currency: '',
    captureCurrency: '',
    exchangeRate: '',
    usdBuyRate: '',
    exchangeRateSource: 'manual',
    exchangeRateDate: '',
    issuedOn: mexicoCityToday(),
    deliveryTime: '30',
    validUntil: '',
    notes: '',
    includeVat: true,
    addVat: true,
    isrFactor: '1.32',
    ajFactor: '1.10',
    vatPercent: DEFAULT_VAT_PERCENT,
    items: [],
    assembly: emptyAssemblyForm(),
    assemblyImageName: '',
    assemblyHasImage: false,
    assemblyImageCleared: false,
  }
}

export function quoteToForm(quote: QuoteDetail): QuoteFormValues {
  return {
    clientId: quote.clientId,
    type: quote.type,
    projectName: quote.projectName ?? '',
    requestedByContactId: quote.requestedByContactId ?? '',
    requestedByName: quote.requestedByName ?? '',
    requestedByEmail: quote.requestedByEmail ?? '',
    attentionTo: quote.attentionTo,
    currency: quote.currency,
    captureCurrency: quote.lineQuote?.captureCurrency ?? '',
    exchangeRate: formatEntryDecimal(quote.lineQuote?.usdSellRate ?? quote.exchangeRate ?? ''),
    usdBuyRate: quote.lineQuote ? formatEntryDecimal(quote.lineQuote.usdBuyRate) : '',
    exchangeRateSource: quote.lineQuote?.exchangeRateSource ?? 'manual',
    exchangeRateDate: quote.lineQuote?.exchangeRateDate ?? '',
    issuedOn: quote.lineQuote?.issuedOn ?? mexicoCityToday(),
    deliveryTime: quote.lineQuote ? String(quote.lineQuote.deliveryDays) : (quote.deliveryTime ?? '30'),
    validUntil: quote.validUntil ?? '',
    notes: quote.notes ?? '',
    includeVat: quote.includeVat,
    addVat: quote.lineQuote?.addVat ?? !quote.includeVat,
    isrFactor: quote.lineQuote ? formatEntryDecimal(quote.lineQuote.isrFactor) : '1.32',
    ajFactor: quote.lineQuote ? formatEntryDecimal(quote.lineQuote.ajFactor) : '1.10',
    vatPercent: vatRateToPercent(quote.vatRate),
    items: quote.lineQuote
      ? quote.lineQuote.lines
          .slice()
          .sort((left, right) => left.position - right.position)
          .map((line) => ({
            key: line.id ?? crypto.randomUUID(),
            lineId: line.id,
            description: line.description,
            quantity: formatEntryDecimal(line.quantity),
            unitPrice: formatEntryDecimal(line.unitPriceInput),
            hasImage: line.hasImage,
            imageName: '',
          }))
      : quote.items
          .filter((item) => item.source !== 'calc')
          .slice()
          .sort((left, right) => left.position - right.position)
          .map((item) => ({
            key: item.id,
            lineId: item.id,
            description: item.description,
            quantity: formatEntryDecimal(item.quantity),
            unitPrice: formatEntryDecimal(item.unitPrice),
            hasImage: false,
            imageName: '',
          })),
    assembly: quote.assembly
      ? assemblyFromResource(quote.assembly)
      : emptyAssemblyForm(),
    assemblyImageName: '',
    assemblyHasImage: quote.assembly?.hasImage ?? false,
    assemblyImageCleared: false,
  }
}

export function isQuoteType(value: string): value is QuoteType {
  return (QUOTE_TYPES as readonly string[]).includes(value)
}

export function isQuoteStatus(value: string): value is QuoteStatus {
  return (QUOTE_STATUSES as readonly string[]).includes(value)
}
