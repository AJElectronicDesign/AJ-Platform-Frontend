import type { Currency } from '@/features/clients/domain/client'
import { sumQuantities } from '@/features/delivery-orders/domain/certificate-money'
import {
  isDeliveryOrderStatus,
  isDeliveryPriority,
  type CertificateDraft,
  type CertificateDraftLine,
  type DeliveryActor,
  type DeliveryAddress,
  type DeliveryCertificate,
  type DeliveryCertificateLine,
  type DeliveryCertificateSummary,
  type DeliveryClientSummary,
  type DeliveryOrder,
  type DeliveryOrderDetail,
  type DeliveryOrderGroupList,
  type DeliveryOrderLine,
  type DeliveryOrderList,
  type DeliveryOrigin,
  type DeliveryProgress,
  type ValidatedBy,
  type CertificateIssuer,
} from '@/features/delivery-orders/domain/delivery-order'

export class InvalidDeliveryOrderResponseError extends Error {
  readonly code = 'invalid_response' as const

  constructor() {
    super('The server returned an invalid delivery order response.')
    this.name = 'InvalidDeliveryOrderResponseError'
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new InvalidDeliveryOrderResponseError()
  }

  return value as Record<string, unknown>
}

function expectString(record: Record<string, unknown>, key: string): string {
  const value = record[key]

  if (typeof value !== 'string') {
    throw new InvalidDeliveryOrderResponseError()
  }

  return value
}

function expectNullableString(record: Record<string, unknown>, key: string): string | null {
  const value = record[key]

  if (value === null) {
    return null
  }

  if (typeof value !== 'string') {
    throw new InvalidDeliveryOrderResponseError()
  }

  return value
}

function optionalString(record: Record<string, unknown>, key: string): string | null {
  if (!(key in record) || record[key] == null) {
    return null
  }

  if (typeof record[key] !== 'string') {
    throw new InvalidDeliveryOrderResponseError()
  }

  return record[key]
}

function parseFolios(value: unknown): string[] {
  if (value == null) return []
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    throw new InvalidDeliveryOrderResponseError()
  }
  return value as string[]
}

function optionalBoolean(record: Record<string, unknown>, key: string): boolean {
  if (!(key in record) || record[key] == null) return false
  return expectBoolean(record, key)
}

function parseIssuer(value: unknown): CertificateIssuer | null {
  if (value == null) return null
  const record = asRecord(value)
  return {
    address: expectString(record, 'address'),
    phone: expectString(record, 'phone'),
    email: expectString(record, 'email'),
  }
}

function expectBoolean(record: Record<string, unknown>, key: string): boolean {
  const value = record[key]

  if (typeof value !== 'boolean') {
    throw new InvalidDeliveryOrderResponseError()
  }

  return value
}

function expectCurrency(value: unknown): Currency {
  if (value !== 'MXN' && value !== 'USD') {
    throw new InvalidDeliveryOrderResponseError()
  }

  return value
}

function expectInteger(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new InvalidDeliveryOrderResponseError()
  }

  return value
}

function parseActor(value: unknown): DeliveryActor | null {
  if (value === null) {
    return null
  }

  const record = asRecord(value)
  const name = record.name

  if (!('name' in record) || (name !== null && typeof name !== 'string')) {
    throw new InvalidDeliveryOrderResponseError()
  }

  return {
    id: expectString(record, 'id'),
    name,
  }
}

function expectActor(record: Record<string, unknown>, key: string): DeliveryActor | null {
  if (!(key in record)) {
    throw new InvalidDeliveryOrderResponseError()
  }

  return parseActor(record[key])
}

function parseClientSummary(value: unknown): DeliveryClientSummary {
  const record = asRecord(value)

  return {
    id: expectString(record, 'id'),
    legalName: expectString(record, 'legalName'),
    tradeName: expectNullableString(record, 'tradeName'),
    rfc: expectString(record, 'rfc'),
    quotePrefix: expectString(record, 'quotePrefix'),
  }
}

function parseAddress(value: unknown): DeliveryAddress {
  const record = asRecord(value)

  return {
    country: expectString(record, 'country'),
    state: expectNullableString(record, 'state'),
    city: expectNullableString(record, 'city'),
    street: expectNullableString(record, 'street'),
    postalCode: expectNullableString(record, 'postalCode'),
    colonia: optionalString(record, 'colonia'),
  }
}

function expectOrigin(record: Record<string, unknown>): DeliveryOrigin {
  if (!('origin' in record)) {
    const source = record.sourceQuoteId
    return typeof source === 'string' && source.length > 0 ? 'quote' : 'manual'
  }

  if (record.origin === 'quote' || record.origin === 'manual') {
    return record.origin
  }

  throw new InvalidDeliveryOrderResponseError()
}

function orderNumberOf(record: Record<string, unknown>): string {
  if (typeof record.orderNumber === 'string' && record.orderNumber.length > 0) {
    return record.orderNumber
  }

  return expectString(record, 'folio')
}

function parseValidatedBy(value: unknown): ValidatedBy | null {
  if (value == null) {
    return null
  }

  const record = asRecord(value)
  return {
    name: expectString(record, 'name'),
    email: expectString(record, 'email'),
    signedAt: expectString(record, 'signedAt'),
  }
}

function parseProgress(value: unknown): DeliveryProgress {
  const record = asRecord(value)

  return {
    ordered: expectString(record, 'ordered'),
    delivered: expectString(record, 'delivered'),
  }
}

function parseLine(value: unknown): DeliveryOrderLine {
  const record = asRecord(value)
  const position = expectInteger(record.position)

  if (position < 1) {
    throw new InvalidDeliveryOrderResponseError()
  }

  return {
    id: expectString(record, 'id'),
    position,
    description: expectString(record, 'description'),
    quantityOrdered: expectString(record, 'quantityOrdered'),
    quantityDelivered: expectString(record, 'quantityDelivered'),
    quantityPending: expectString(record, 'quantityPending'),
    unitPrice: expectString(record, 'unitPrice'),
    lineTotal: expectString(record, 'lineTotal'),
    productAlias: optionalString(record, 'productAlias'),
    sourceQuoteItemId: expectNullableString(record, 'sourceQuoteItemId'),
  }
}

function parseCertificateSummary(value: unknown): DeliveryCertificateSummary {
  const record = asRecord(value)

  return {
    id: expectString(record, 'id'),
    folio: expectString(record, 'folio'),
    deliveryDate: expectString(record, 'deliveryDate'),
    receivedBy: expectNullableString(record, 'receivedBy'),
    senderUserId: expectString(record, 'senderUserId'),
    sender: expectActor(record, 'sender'),
    subtotal: expectString(record, 'subtotal'),
    vatAmount: expectString(record, 'vatAmount'),
    total: expectString(record, 'total'),
    quantity: certificateQuantity(record),
    createdAt: expectString(record, 'createdAt'),
  }
}

function certificateQuantity(record: Record<string, unknown>): string | null {
  if (!Array.isArray(record.lines)) {
    return null
  }

  const quantities = record.lines.map((line) => {
    const item = asRecord(line)
    return expectString(item, 'quantity')
  })
  return sumQuantities(quantities)
}

function parseCertificateLine(value: unknown): DeliveryCertificateLine {
  const record = asRecord(value)
  const position = expectInteger(record.position)

  if (position < 1) {
    throw new InvalidDeliveryOrderResponseError()
  }

  return {
    id: expectString(record, 'id'),
    orderItemId: expectNullableString(record, 'orderItemId'),
    position,
    description: expectString(record, 'description'),
    productAlias: optionalString(record, 'productAlias'),
    quantity: expectString(record, 'quantity'),
    unitPrice: expectString(record, 'unitPrice'),
    lineTotal: expectString(record, 'lineTotal'),
  }
}

export function parseDeliveryOrder(value: unknown): DeliveryOrder {
  const record = asRecord(value)
  const status = record.status
  const priority = record.priority
  const deliveryCount = expectInteger(record.deliveryCount)

  if (typeof status !== 'string' || !isDeliveryOrderStatus(status)) {
    throw new InvalidDeliveryOrderResponseError()
  }

  if (typeof priority !== 'string' || !isDeliveryPriority(priority)) {
    throw new InvalidDeliveryOrderResponseError()
  }

  if (deliveryCount < 0) {
    throw new InvalidDeliveryOrderResponseError()
  }

  return {
    id: expectString(record, 'id'),
    clientId: expectString(record, 'clientId'),
    origin: expectOrigin(record),
    orderNumber: orderNumberOf(record),
    sourceQuoteId: expectNullableString(record, 'sourceQuoteId'),
    folio: expectString(record, 'folio'),
    clientPoNumber: expectNullableString(record, 'clientPoNumber'),
    status,
    priority,
    startDate: expectString(record, 'startDate'),
    dueDate: expectNullableString(record, 'dueDate'),
    currency: expectCurrency(record.currency),
    certificatePrefix: expectString(record, 'certificatePrefix'),
    progress: parseProgress(record.progress),
    deliveryCount,
    sourceQuoteFolio: optionalString(record, 'sourceQuoteFolio'),
    certificateFolios: parseFolios(record.certificateFolios),
    cancelledAt: expectNullableString(record, 'cancelledAt'),
    cancelledByUserId: expectNullableString(record, 'cancelledByUserId'),
    cancelledBy: expectActor(record, 'cancelledBy'),
    createdByUserId: expectNullableString(record, 'createdByUserId'),
    createdBy: expectActor(record, 'createdBy'),
    updatedByUserId: expectNullableString(record, 'updatedByUserId'),
    updatedBy: expectActor(record, 'updatedBy'),
    createdAt: expectString(record, 'createdAt'),
    updatedAt: expectString(record, 'updatedAt'),
    version: expectString(record, 'version'),
    client: parseClientSummary(record.client),
  }
}

export function parseDeliveryOrderDetail(value: unknown): DeliveryOrderDetail {
  const record = asRecord(value)
  const lines = record.lines
  const certificates = record.certificates

  if (!Array.isArray(lines) || !Array.isArray(certificates)) {
    throw new InvalidDeliveryOrderResponseError()
  }

  return {
    ...parseDeliveryOrder(value),
    address: parseAddress(record.address),
    requestedByName: expectNullableString(record, 'requestedByName'),
    requestedByEmail: expectNullableString(record, 'requestedByEmail'),
    includeVat: expectBoolean(record, 'includeVat'),
    vatRate: expectString(record, 'vatRate'),
    vatIncluded: optionalBoolean(record, 'vatIncluded'),
    notes: expectNullableString(record, 'notes'),
    subtotal: expectString(record, 'subtotal'),
    vatAmount: expectString(record, 'vatAmount'),
    total: expectString(record, 'total'),
    lines: lines.map(parseLine),
    certificates: certificates.map(parseCertificateSummary),
  }
}

export function parseDeliveryOrderEnvelope(value: unknown): DeliveryOrderDetail {
  const record = asRecord(value)
  return parseDeliveryOrderDetail(record.order)
}

export function parseDeliveryOrderList(value: unknown): DeliveryOrderList {
  const record = asRecord(value)
  const items = record.items
  const page = record.page
  const pageSize = record.pageSize
  const total = record.total

  if (!Array.isArray(items) || !Number.isInteger(page) || !Number.isInteger(pageSize) || !Number.isInteger(total)) {
    throw new InvalidDeliveryOrderResponseError()
  }

  return {
    items: items.map(parseDeliveryOrder),
    page: page as number,
    pageSize: pageSize as number,
    total: total as number,
  }
}

export function parseDeliveryCertificate(value: unknown): DeliveryCertificate {
  const record = asRecord(value)
  const lines = record.lines

  if (!Array.isArray(lines)) {
    throw new InvalidDeliveryOrderResponseError()
  }

  return {
    id: expectString(record, 'id'),
    deliveryOrderId: expectString(record, 'deliveryOrderId'),
    clientId: expectString(record, 'clientId'),
    folio: expectString(record, 'folio'),
    certificatePrefix: expectString(record, 'certificatePrefix'),
    deliveryDate: expectString(record, 'deliveryDate'),
    address: parseAddress(record.address),
    receivedBy: expectNullableString(record, 'receivedBy'),
    senderUserId: expectString(record, 'senderUserId'),
    sender: expectActor(record, 'sender'),
    notes: expectNullableString(record, 'notes'),
    deliveryAddressText: optionalString(record, 'deliveryAddressText'),
    companyName: optionalString(record, 'companyName'),
    orderedBy: optionalString(record, 'orderedBy'),
    purchaseOrder: optionalString(record, 'purchaseOrder'),
    relatedDeliveries: optionalString(record, 'relatedDeliveries'),
    validatedBy: 'validatedBy' in record ? parseValidatedBy(record.validatedBy) : null,
    issuer: parseIssuer(record.issuer),
    currency: expectCurrency(record.currency),
    includeVat: expectBoolean(record, 'includeVat'),
    vatRate: expectString(record, 'vatRate'),
    subtotal: expectString(record, 'subtotal'),
    vatAmount: expectString(record, 'vatAmount'),
    total: expectString(record, 'total'),
    createdByUserId: expectNullableString(record, 'createdByUserId'),
    createdBy: expectActor(record, 'createdBy'),
    updatedByUserId: expectNullableString(record, 'updatedByUserId'),
    updatedBy: expectActor(record, 'updatedBy'),
    createdAt: expectString(record, 'createdAt'),
    updatedAt: expectString(record, 'updatedAt'),
    version: expectString(record, 'version'),
    lines: lines.map(parseCertificateLine),
  }
}

export function parseDeliveryEnvelope(value: unknown): DeliveryCertificate {
  const record = asRecord(value)
  return parseDeliveryCertificate(record.delivery ?? record.certificate)
}

export function parseCertificateEnvelope(value: unknown): DeliveryCertificate {
  const record = asRecord(value)
  return parseDeliveryCertificate(record.certificate)
}

function parseDraftLine(value: unknown): CertificateDraftLine {
  const record = asRecord(value)
  const position = expectInteger(record.position)

  if (position < 1) {
    throw new InvalidDeliveryOrderResponseError()
  }

  return {
    orderItemId: expectNullableString(record, 'orderItemId'),
    position,
    description: expectString(record, 'description'),
    productAlias: optionalString(record, 'productAlias'),
    quantity: expectString(record, 'quantity'),
    unitPrice: expectString(record, 'unitPrice'),
    lineTotal: expectString(record, 'lineTotal'),
  }
}

export function parseCertificateDraft(value: unknown): CertificateDraft {
  const record = asRecord(value)
  const draft = asRecord(record.draft)
  const lines = draft.lines

  if (!Array.isArray(lines)) {
    throw new InvalidDeliveryOrderResponseError()
  }

  return {
    deliveryDate: expectString(draft, 'deliveryDate'),
    folio: expectString(draft, 'folio'),
    purchaseOrder: optionalString(draft, 'purchaseOrder'),
    deliveryAddressText: optionalString(draft, 'deliveryAddressText'),
    companyName: optionalString(draft, 'companyName'),
    orderedBy: optionalString(draft, 'orderedBy'),
    notes: optionalString(draft, 'notes'),
    relatedDeliveries: optionalString(draft, 'relatedDeliveries'),
    issuer: parseIssuer(draft.issuer),
    currency: expectCurrency(draft.currency),
    includeVat: expectBoolean(draft, 'includeVat'),
    vatRate: expectString(draft, 'vatRate'),
    lines: lines.map(parseDraftLine),
    subtotal: expectString(draft, 'subtotal'),
    vatAmount: expectString(draft, 'vatAmount'),
    total: expectString(draft, 'total'),
  }
}

export function parseDeliveryOrderGroups(value: unknown): DeliveryOrderGroupList {
  const record = asRecord(value)
  const groups = record.groups
  const page = record.page
  const pageSize = record.pageSize
  const total = record.total

  if (!Array.isArray(groups) || !Number.isInteger(page) || !Number.isInteger(pageSize) || !Number.isInteger(total)) {
    throw new InvalidDeliveryOrderResponseError()
  }

  return {
    groups: groups.map((group) => {
      const item = asRecord(group)
      const orders = item.orders
      const orderCount = expectInteger(item.orderCount)

      if (!Array.isArray(orders) || orderCount < 0) {
        throw new InvalidDeliveryOrderResponseError()
      }

      return {
        client: parseClientSummary(item.client),
        orderCount,
        orders: orders.map(parseDeliveryOrder),
      }
    }),
    page: page as number,
    pageSize: pageSize as number,
    total: total as number,
  }
}

export function parseNextOrderNumber(value: unknown): string {
  return expectString(asRecord(value), 'orderNumber')
}
