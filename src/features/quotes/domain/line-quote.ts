import type { Currency } from '@/features/clients/domain/client'
import type { CalcPreviewLine, ExchangeRateSource } from '@/features/quotes/domain/assembly'
import type { QuotePreview } from '@/features/quotes/domain/preview'

export const DELIVERY_DAYS = [30, 60, 90, 120] as const
export type DeliveryDays = (typeof DELIVERY_DAYS)[number]
export const LINE_IMAGE_MAX_BYTES = 2 * 1024 * 1024

export function isDeliveryDays(value: number): value is DeliveryDays {
  return (DELIVERY_DAYS as readonly number[]).includes(value)
}

/** Captured price. The server multiplies by IVA, ISR and AJ. */
export interface LineQuoteLineInput {
  description: string
  quantity: string
  unitPrice: string
}

export interface LineQuoteInput {
  /** Currency the unit prices are captured in. */
  captureCurrency: Currency
  usdSellRate: string
  usdBuyRate: string | null
  exchangeRateSource: ExchangeRateSource
  exchangeRateDate: string | null
  issuedOn: string | null
  deliveryDays: DeliveryDays
  addVat: boolean
  isrFactor: string
  ajFactor: string
  lines: LineQuoteLineInput[]
}

export interface LineQuoteLineResource {
  id: string | null
  position: number
  description: string
  quantity: string
  unitPriceInput: string
  unitPrice: string
  lineTotal: string
  hasImage: boolean
}

export interface LineQuoteResource {
  /** Null for quotes saved before the capture currency existed (same as the quote). */
  captureCurrency: Currency | null
  usdSellRate: string
  usdBuyRate: string
  exchangeRateSource: ExchangeRateSource
  exchangeRateDate: string | null
  issuedOn: string
  deliveryDays: DeliveryDays
  addVat: boolean
  ivaFactor: string
  isrFactor: string
  ajFactor: string
  lines: LineQuoteLineResource[]
}

export interface CalculateLineQuoteBody {
  type: 'services_material' | 'projects'
  currency: Currency
  clientLegalName?: string | null
  locale?: 'es' | 'en'
  lineQuote: LineQuoteInput
}

export interface LineQuoteCalculation {
  currency: Currency
  lineQuote: LineQuoteResource
  lines: CalcPreviewLine[]
  preview: QuotePreview | null
  subtotal: string
  vatAmount: string
  total: string
}
