import type { Currency } from '@/features/clients/domain/client'
import {
  isCalcSection,
  isExchangeRateSource,
  isItemSource,
  isPaymentTerms,
  type AssemblyResource,
  type CalcPreviewLine,
  type AssemblyCalculation,
  type CardResource,
  type DigikeyResult,
  type UsdMxnRate,
} from '@/features/quotes/domain/assembly'
import { isPreviewKind, isPreviewLocale, type QuotePreview } from '@/features/quotes/domain/preview'
import {
  isDeliveryDays,
  type LineQuoteCalculation,
  type LineQuoteLineResource,
  type LineQuoteResource,
} from '@/features/quotes/domain/line-quote'
import {
  isQuoteStatus,
  isQuoteType,
  type Quote,
  type QuoteActor,
  type QuoteClientSummary,
  type QuoteDetail,
  type QuoteItem,
  type QuoteList,
} from '@/features/quotes/domain/quote'

export class InvalidQuoteResponseError extends Error {
  readonly code = 'invalid_response' as const
  readonly field: string | null

  constructor(field?: string) {
    super(
      field
        ? `The server returned an invalid quote response at "${field}".`
        : 'The server returned an invalid quote response.',
    )
    this.name = 'InvalidQuoteResponseError'
    this.field = field ?? null
    if (import.meta.env.DEV && import.meta.env.MODE !== 'test') {
      console.error(this.message)
    }
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new InvalidQuoteResponseError()
  }

  return value as Record<string, unknown>
}

function expectString(record: Record<string, unknown>, key: string): string {
  const value = record[key]

  if (typeof value !== 'string') {
    throw new InvalidQuoteResponseError(key)
  }

  return value
}

function expectNullableString(record: Record<string, unknown>, key: string): string | null {
  const value = record[key]

  if (value === null) {
    return null
  }

  if (typeof value !== 'string') {
    throw new InvalidQuoteResponseError(key)
  }

  return value
}

function expectBoolean(record: Record<string, unknown>, key: string): boolean {
  const value = record[key]

  if (typeof value !== 'boolean') {
    throw new InvalidQuoteResponseError(key)
  }

  return value
}

function optionalBoolean(record: Record<string, unknown>, key: string, fallback: boolean): boolean {
  if (!(key in record) || record[key] == null) return fallback
  return expectBoolean(record, key)
}

function expectCurrency(value: unknown): Currency {
  if (value !== 'MXN' && value !== 'USD') {
    throw new InvalidQuoteResponseError()
  }

  return value
}

function expectInteger(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new InvalidQuoteResponseError()
  }

  return value
}

function parseActor(value: unknown): QuoteActor | null {
  if (value === null) {
    return null
  }

  const record = asRecord(value)
  const name = record.name

  if (!('name' in record) || (name !== null && typeof name !== 'string')) {
    throw new InvalidQuoteResponseError()
  }

  return {
    id: expectString(record, 'id'),
    name,
  }
}

function expectActor(record: Record<string, unknown>, key: string): QuoteActor | null {
  if (!(key in record)) {
    throw new InvalidQuoteResponseError()
  }

  return parseActor(record[key])
}

function parseClientSummary(value: unknown): QuoteClientSummary {
  const record = asRecord(value)

  return {
    id: expectString(record, 'id'),
    legalName: expectString(record, 'legalName'),
    tradeName: expectNullableString(record, 'tradeName'),
    rfc: expectString(record, 'rfc'),
    quotePrefix: expectString(record, 'quotePrefix'),
  }
}

function parseItem(value: unknown): QuoteItem {
  const record = asRecord(value)
  const position = expectInteger(record.position)

  if (position < 1) {
    throw new InvalidQuoteResponseError()
  }

  return {
    id: expectString(record, 'id'),
    position,
    description: expectString(record, 'description'),
    quantity: expectString(record, 'quantity'),
    unitPrice: expectString(record, 'unitPrice'),
    lineTotal: expectString(record, 'lineTotal'),
    source: readSource(record),
    calcSection: readCalcSection(record),
  }
}

export function parseQuote(value: unknown): Quote {
  const record = asRecord(value)
  const type = record.type
  const status = record.status

  if (typeof type !== 'string' || !isQuoteType(type)) {
    throw new InvalidQuoteResponseError()
  }

  if (typeof status !== 'string' || !isQuoteStatus(status)) {
    throw new InvalidQuoteResponseError()
  }

  return {
    id: expectString(record, 'id'),
    clientId: expectString(record, 'clientId'),
    folio: expectString(record, 'folio'),
    type,
    status,
    projectName: expectNullableString(record, 'projectName'),
    requestedByContactId: expectNullableString(record, 'requestedByContactId'),
    requestedByName: expectNullableString(record, 'requestedByName'),
    requestedByEmail: expectNullableString(record, 'requestedByEmail'),
    attentionTo: expectString(record, 'attentionTo'),
    currency: expectCurrency(record.currency),
    exchangeRate: expectNullableString(record, 'exchangeRate'),
    ...('usdBuyRate' in record ? { usdBuyRate: expectNullableString(record, 'usdBuyRate') } : {}),
    ...('issuedOn' in record ? { issuedOn: expectNullableString(record, 'issuedOn') } : {}),
    deliveryTime: expectNullableString(record, 'deliveryTime'),
    validUntil: expectNullableString(record, 'validUntil'),
    includeVat: expectBoolean(record, 'includeVat'),
    ...('addVat' in record ? { addVat: expectBoolean(record, 'addVat') } : {}),
    ...('isrFactor' in record ? { isrFactor: expectNullableString(record, 'isrFactor') } : {}),
    ...('ajFactor' in record ? { ajFactor: expectNullableString(record, 'ajFactor') } : {}),
    vatRate: expectString(record, 'vatRate'),
    subtotal: expectString(record, 'subtotal'),
    vatAmount: expectString(record, 'vatAmount'),
    total: expectString(record, 'total'),
    sentAt: expectNullableString(record, 'sentAt'),
    sentByUserId: expectNullableString(record, 'sentByUserId'),
    sentBy: expectActor(record, 'sentBy'),
    acceptedAt: expectNullableString(record, 'acceptedAt'),
    acceptedByUserId: expectNullableString(record, 'acceptedByUserId'),
    acceptedBy: expectActor(record, 'acceptedBy'),
    rejectedAt: expectNullableString(record, 'rejectedAt'),
    rejectedByUserId: expectNullableString(record, 'rejectedByUserId'),
    rejectedBy: expectActor(record, 'rejectedBy'),
    createdByUserId: expectNullableString(record, 'createdByUserId'),
    createdBy: expectActor(record, 'createdBy'),
    updatedByUserId: expectNullableString(record, 'updatedByUserId'),
    updatedBy: expectActor(record, 'updatedBy'),
    createdAt: expectString(record, 'createdAt'),
    updatedAt: expectString(record, 'updatedAt'),
    version: expectString(record, 'version'),
    deliveryOrderId: expectNullableString(record, 'deliveryOrderId'),
    deliveryOrderNumber:
      'deliveryOrderNumber' in record ? expectNullableString(record, 'deliveryOrderNumber') : null,
    client: parseClientSummary(record.client),
  }
}

export function parseQuoteDetail(value: unknown): QuoteDetail {
  const record = asRecord(value)
  const items = record.items

  if (!Array.isArray(items)) {
    throw new InvalidQuoteResponseError()
  }

  return {
    ...parseQuote(value),
    notes: expectNullableString(record, 'notes'),
    items: items.map(parseItem),
    assembly: record.assembly == null ? null : parseAssemblyResource(record.assembly),
    lineQuote: record.lineQuote == null ? null : parseLineQuoteResource(record.lineQuote),
  }
}

export function parseQuoteEnvelope(value: unknown): QuoteDetail {
  const record = asRecord(value)
  return parseQuoteDetail(record.quote)
}

export function parseQuoteList(value: unknown): QuoteList {
  const record = asRecord(value)
  const items = record.items
  const page = record.page
  const pageSize = record.pageSize
  const total = record.total

  if (!Array.isArray(items) || !Number.isInteger(page) || !Number.isInteger(pageSize) || !Number.isInteger(total)) {
    throw new InvalidQuoteResponseError()
  }

  return {
    items: items.map(parseQuote),
    page: page as number,
    pageSize: pageSize as number,
    total: total as number,
  }
}

function readSource(record: Record<string, unknown>): QuoteItem['source'] {
  if (!('source' in record) || record.source == null) {
    return 'manual'
  }

  if (typeof record.source !== 'string' || !isItemSource(record.source)) {
    throw new InvalidQuoteResponseError()
  }

  return record.source
}

function readCalcSection(record: Record<string, unknown>): QuoteItem['calcSection'] {
  if (!('calcSection' in record) || record.calcSection == null) {
    return null
  }

  if (typeof record.calcSection !== 'string' || !isCalcSection(record.calcSection)) {
    throw new InvalidQuoteResponseError('calcSection')
  }

  return record.calcSection
}

function expectNullableNumber(record: Record<string, unknown>, key: string): number | null {
  const value = record[key]

  if (value === null) {
    return null
  }

  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new InvalidQuoteResponseError(key)
  }

  return value
}

function parseDigikey(value: unknown): DigikeyResult {
  const record = asRecord(value)

  return {
    digikeyUsd: expectString(record, 'digikeyUsd'),
    baseUsd: expectString(record, 'baseUsd'),
    ajUsd: expectString(record, 'ajUsd'),
  }
}

function parseCard(value: unknown): CardResource {
  const record = asRecord(value)
  const components = asRecord(record.components)
  const pcb = asRecord(record.pcb)
  const service = asRecord(record.assemblyService)
  const position = record.position

  if (typeof position !== 'number' || !Number.isInteger(position) || position < 1) {
    throw new InvalidQuoteResponseError()
  }

  if (!Array.isArray(components.digikey)) {
    throw new InvalidQuoteResponseError()
  }

  return {
    id: expectString(record, 'id'),
    position,
    name: expectString(record, 'name'),
    includeComponents: optionalBoolean(record, 'includeComponents', true),
    includePcb: optionalBoolean(record, 'includePcb', true),
    includeAssembly: optionalBoolean(record, 'includeAssembly', true),
    components: {
      excelName: expectNullableString(components, 'excelName'),
      mpnCount: expectNullableNumber(components, 'mpnCount'),
      unavailableCount: expectNullableNumber(components, 'unavailableCount'),
      leadTime: expectNullableString(components, 'leadTime'),
      mouserUsd: expectString(components, 'mouserUsd'),
      mouserIvaUsd: expectString(components, 'mouserIvaUsd'),
      mouserAjUsd: expectString(components, 'mouserAjUsd'),
      digikey: components.digikey.map(parseDigikey),
      totalUsd: expectString(components, 'totalUsd'),
      totalCurrency: expectString(components, 'totalCurrency'),
      perPiece: expectString(components, 'perPiece'),
      chargedCurrency: expectString(components, 'chargedCurrency'),
    },
    pcb: {
      name: expectNullableString(pcb, 'name'),
      layers: expectNullableString(pcb, 'layers'),
      size: expectNullableString(pcb, 'size'),
      color: expectNullableString(pcb, 'color'),
      leadTime: expectNullableString(pcb, 'leadTime'),
      hasImage: expectBoolean(pcb, 'hasImage'),
      purchaseUsd: expectString(pcb, 'purchaseUsd'),
      shippingUsd: expectString(pcb, 'shippingUsd'),
      taxUsd: expectString(pcb, 'taxUsd'),
      releaseUsd: expectString(pcb, 'releaseUsd'),
      totalUsd: expectString(pcb, 'totalUsd'),
      ajUsd: expectString(pcb, 'ajUsd'),
      totalCurrency: expectString(pcb, 'totalCurrency'),
      perPiece: expectString(pcb, 'perPiece'),
      chargedCurrency: expectString(pcb, 'chargedCurrency'),
    },
    assemblyService: {
      name: expectNullableString(service, 'name'),
      layers: expectNullableString(service, 'layers'),
      mpn: expectNullableNumber(service, 'mpn'),
      smt: expectNullableNumber(service, 'smt'),
      th: expectNullableNumber(service, 'th'),
      leadTime: expectNullableString(service, 'leadTime'),
      costUsd: expectString(service, 'costUsd'),
      taxUsd: expectString(service, 'taxUsd'),
      ajUsd: expectString(service, 'ajUsd'),
      totalCurrency: expectString(service, 'totalCurrency'),
      perPiece: expectString(service, 'perPiece'),
      chargedCurrency: expectString(service, 'chargedCurrency'),
    },
  }
}

export function parseAssemblyResource(value: unknown): AssemblyResource {
  const record = asRecord(value)
  const factors = asRecord(record.factors)
  const paymentTerms = record.paymentTerms
  const source = record.exchangeRateSource
  const quantity = record.quantity

  if (typeof paymentTerms !== 'string' || !isPaymentTerms(paymentTerms)) {
    throw new InvalidQuoteResponseError()
  }

  if (typeof source !== 'string' || !isExchangeRateSource(source)) {
    throw new InvalidQuoteResponseError()
  }

  if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1) {
    throw new InvalidQuoteResponseError()
  }

  if (!Array.isArray(record.cards)) {
    throw new InvalidQuoteResponseError()
  }

  return {
    quantity,
    captureCurrency: record.captureCurrency === 'MXN' ? 'MXN' : 'USD',
    usdSellRate: expectString(record, 'usdSellRate'),
    usdBuyRate: expectString(record, 'usdBuyRate'),
    exchangeRateSource: source,
    exchangeRateDate: expectNullableString(record, 'exchangeRateDate'),
    paymentTerms,
    addVat: expectBoolean(record, 'addVat'),
    hasImage: optionalBoolean(record, 'hasImage', false),
    includeComponents: optionalBoolean(record, 'includeComponents', true),
    includePcb: optionalBoolean(record, 'includePcb', true),
    ivaFactor: expectString(record, 'ivaFactor'),
    issuedOn: expectString(record, 'issuedOn'),
    factors: {
      isrComponents: expectString(factors, 'isrComponents'),
      dhlComponentsUsd: expectString(factors, 'dhlComponentsUsd'),
      isrPcb: expectString(factors, 'isrPcb'),
      dhlPcbUsd: expectString(factors, 'dhlPcbUsd'),
      isrAssembly: expectString(factors, 'isrAssembly'),
      dhlAssemblyUsd: expectString(factors, 'dhlAssemblyUsd'),
      ajComponents: expectString(factors, 'ajComponents'),
      ajDigikey: expectString(factors, 'ajDigikey'),
      ajPcb: expectString(factors, 'ajPcb'),
      ajAssembly: expectString(factors, 'ajAssembly'),
      releaseFactor: expectString(factors, 'releaseFactor'),
    },
    cards: record.cards.map(parseCard),
  }
}

function parseCalcLine(value: unknown): CalcPreviewLine {
  const record = asRecord(value)

  return {
    description: expectString(record, 'description'),
    quantity: expectString(record, 'quantity'),
    unitPrice: expectString(record, 'unitPrice'),
    lineTotal: expectString(record, 'lineTotal'),
    source: readSource(record),
    calcSection: readCalcSection(record),
    ...('cardId' in record ? { cardId: expectNullableString(record, 'cardId') } : {}),
  }
}

function parseLineQuoteLine(value: unknown): LineQuoteLineResource {
  const record = asRecord(value)
  const position = expectInteger(record.position)
  const id = record.id
  if (position < 1) throw new InvalidQuoteResponseError('lineQuote.lines.position')
  if (id != null && typeof id !== 'string') throw new InvalidQuoteResponseError('lineQuote.lines.id')
  return {
    id: typeof id === 'string' ? id : null,
    position,
    description: expectString(record, 'description'),
    quantity: expectString(record, 'quantity'),
    unitPriceInput: expectString(record, 'unitPriceInput'),
    unitPrice: expectString(record, 'unitPrice'),
    lineTotal: expectString(record, 'lineTotal'),
    hasImage: expectBoolean(record, 'hasImage'),
  }
}

export function parseLineQuoteResource(value: unknown): LineQuoteResource {
  const record = asRecord(value)
  const source = record.exchangeRateSource
  const days = record.deliveryDays
  if (typeof source !== 'string' || !isExchangeRateSource(source)) throw new InvalidQuoteResponseError('lineQuote.exchangeRateSource')
  if (typeof days !== 'number' || !isDeliveryDays(days)) throw new InvalidQuoteResponseError('lineQuote.deliveryDays')
  if (!Array.isArray(record.lines)) throw new InvalidQuoteResponseError('lineQuote.lines')
  return {
    captureCurrency: record.captureCurrency === 'MXN' || record.captureCurrency === 'USD' ? record.captureCurrency : null,
    usdSellRate: expectString(record, 'usdSellRate'),
    usdBuyRate: expectString(record, 'usdBuyRate'),
    exchangeRateSource: source,
    exchangeRateDate: expectNullableString(record, 'exchangeRateDate'),
    issuedOn: expectString(record, 'issuedOn'),
    deliveryDays: days,
    addVat: expectBoolean(record, 'addVat'),
    ivaFactor: expectString(record, 'ivaFactor'),
    isrFactor: expectString(record, 'isrFactor'),
    ajFactor: expectString(record, 'ajFactor'),
    lines: record.lines.map(parseLineQuoteLine),
  }
}

export function parseLineQuoteCalculation(value: unknown): LineQuoteCalculation {
  const record = asRecord(value)
  const lines = record.lines
  return {
    currency: expectCurrency(record.currency),
    lineQuote: parseLineQuoteResource(record.lineQuote),
    lines: Array.isArray(lines) ? lines.map(parseCalcLine) : [],
    preview: record.preview == null ? null : parseQuotePreview(record.preview),
    subtotal: expectString(record, 'subtotal'),
    vatAmount: expectString(record, 'vatAmount'),
    total: expectString(record, 'total'),
  }
}

export function parseAssemblyCalculation(value: unknown): AssemblyCalculation {
  const record = asRecord(value)
  const lines = record.lines

  if (!Array.isArray(lines)) {
    throw new InvalidQuoteResponseError()
  }

  return {
    currency: expectCurrency(record.currency),
    assembly: parseAssemblyResource(record.assembly),
    lines: lines.map(parseCalcLine),
    preview: record.preview == null ? null : parseQuotePreview(record.preview),
    subtotal: expectString(record, 'subtotal'),
    vatAmount: expectString(record, 'vatAmount'),
    total: expectString(record, 'total'),
  }
}

export function parseQuotePreview(value: unknown): QuotePreview {
  const record = asRecord(value)
  const rows = record.rows
  const issuer = asRecord(record.issuer)
  const locale = record.locale
  const paymentTerms = record.paymentTerms

  if (typeof locale !== 'string' || !isPreviewLocale(locale)) throw new InvalidQuoteResponseError('locale')
  if (typeof paymentTerms !== 'string' || !isPaymentTerms(paymentTerms)) throw new InvalidQuoteResponseError('paymentTerms')
  if (!Array.isArray(rows)) throw new InvalidQuoteResponseError('rows')

  return {
    persisted: expectBoolean(record, 'persisted'),
    locale,
    issuedOn: expectString(record, 'issuedOn'),
    city: expectNullableString(record, 'city'),
    projectName: expectNullableString(record, 'projectName'),
    companyName: expectNullableString(record, 'companyName'),
    attentionTo: expectNullableString(record, 'attentionTo'),
    requestedByName: expectNullableString(record, 'requestedByName'),
    requestedByEmail: expectNullableString(record, 'requestedByEmail'),
    paymentTerms,
    notes: expectNullableString(record, 'notes'),
    addVat: expectBoolean(record, 'addVat'),
    showVatBreakdown: expectBoolean(record, 'showVatBreakdown'),
    rows: rows.map((row) => {
      const item = asRecord(row)
      const kind = item.kind
      const position = item.position
      if (typeof kind !== 'string' || !isPreviewKind(kind)) throw new InvalidQuoteResponseError('rows.kind')
      if (typeof position !== 'number' || !Number.isInteger(position)) throw new InvalidQuoteResponseError('rows.position')
      return {
        position,
        kind,
        cardId: expectNullableString(item, 'cardId'),
        description: expectString(item, 'description'),
        quantity: expectString(item, 'quantity'),
        unitPrice: expectString(item, 'unitPrice'),
        lineTotal: expectString(item, 'lineTotal'),
      }
    }),
    subtotal: expectString(record, 'subtotal'),
    vatAmount: expectString(record, 'vatAmount'),
    total: expectString(record, 'total'),
    signedByName: expectNullableString(record, 'signedByName'),
    signedByEmail: expectNullableString(record, 'signedByEmail'),
    signedAt: expectNullableString(record, 'signedAt'),
    issuer: {
      legalName: expectString(issuer, 'legalName'),
      address: expectString(issuer, 'address'),
      phone: expectString(issuer, 'phone'),
      email: expectString(issuer, 'email'),
    },
  }
}

export function parseUsdMxnRate(value: unknown): UsdMxnRate {
  const record = asRecord(value)

  if (record.source !== 'frankfurter' || typeof record.cached !== 'boolean') {
    throw new InvalidQuoteResponseError()
  }

  return {
    rate: expectString(record, 'rate'),
    date: expectString(record, 'date'),
    source: 'frankfurter',
    cached: record.cached,
  }
}
