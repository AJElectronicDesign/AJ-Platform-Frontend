import type { Currency } from '@/features/clients/domain/client'
import {
  isCalcSection,
  isExchangeRateSource,
  isItemSource,
  isPaymentTerms,
  type AssemblyResource,
  type CalcPreviewLine,
  type AssemblyCalculation,
  type DigikeyResult,
  type UsdMxnRate,
} from '@/features/quotes/domain/assembly'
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

  constructor() {
    super('The server returned an invalid quote response.')
    this.name = 'InvalidQuoteResponseError'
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
    throw new InvalidQuoteResponseError()
  }

  return value
}

function expectNullableString(record: Record<string, unknown>, key: string): string | null {
  const value = record[key]

  if (value === null) {
    return null
  }

  if (typeof value !== 'string') {
    throw new InvalidQuoteResponseError()
  }

  return value
}

function expectBoolean(record: Record<string, unknown>, key: string): boolean {
  const value = record[key]

  if (typeof value !== 'boolean') {
    throw new InvalidQuoteResponseError()
  }

  return value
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
    deliveryTime: expectNullableString(record, 'deliveryTime'),
    validUntil: expectNullableString(record, 'validUntil'),
    includeVat: expectBoolean(record, 'includeVat'),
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
    throw new InvalidQuoteResponseError()
  }

  return record.calcSection
}

function expectNullableNumber(record: Record<string, unknown>, key: string): number | null {
  const value = record[key]

  if (value === null) {
    return null
  }

  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new InvalidQuoteResponseError()
  }

  return value
}

function parseDigikey(value: unknown): DigikeyResult {
  const record = asRecord(value)

  return {
    digikeyUsd: expectString(record, 'digikeyUsd'),
    taxUsd: expectString(record, 'taxUsd'),
    ajUsd: expectString(record, 'ajUsd'),
  }
}

export function parseAssemblyResource(value: unknown): AssemblyResource {
  const record = asRecord(value)
  const factors = asRecord(record.factors)
  const components = asRecord(record.components)
  const pcb = asRecord(record.pcb)
  const service = asRecord(record.assemblyService)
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

  if (!Array.isArray(components.digikey)) {
    throw new InvalidQuoteResponseError()
  }

  return {
    quantity,
    usdSellRate: expectString(record, 'usdSellRate'),
    usdBuyRate: expectString(record, 'usdBuyRate'),
    exchangeRateSource: source,
    exchangeRateDate: expectNullableString(record, 'exchangeRateDate'),
    paymentTerms,
    showVatLegend: expectBoolean(record, 'showVatLegend'),
    factors: {
      ivaFactor: expectString(factors, 'ivaFactor'),
      isrFactor: expectString(factors, 'isrFactor'),
      dhlUsd: expectString(factors, 'dhlUsd'),
      ajComponents: expectString(factors, 'ajComponents'),
      ajDigikey: expectString(factors, 'ajDigikey'),
      ajPcb: expectString(factors, 'ajPcb'),
      ajAssembly: expectString(factors, 'ajAssembly'),
      releaseFactor: expectString(factors, 'releaseFactor'),
    },
    components: {
      included: expectBoolean(components, 'included'),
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
      included: expectBoolean(pcb, 'included'),
      name: expectNullableString(pcb, 'name'),
      layers: expectNullableString(pcb, 'layers'),
      size: expectNullableString(pcb, 'size'),
      color: expectNullableString(pcb, 'color'),
      leadTime: expectNullableString(pcb, 'leadTime'),
      imageFilename: expectNullableString(pcb, 'imageFilename'),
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

function parseCalcLine(value: unknown): CalcPreviewLine {
  const record = asRecord(value)

  return {
    description: expectString(record, 'description'),
    quantity: expectString(record, 'quantity'),
    unitPrice: expectString(record, 'unitPrice'),
    lineTotal: expectString(record, 'lineTotal'),
    source: readSource(record),
    calcSection: readCalcSection(record),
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
    subtotal: expectString(record, 'subtotal'),
    vatAmount: expectString(record, 'vatAmount'),
    total: expectString(record, 'total'),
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
