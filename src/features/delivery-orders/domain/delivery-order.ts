import type { Currency } from '@/features/clients/domain/client'

export const DELIVERY_ORDER_STATUSES = ['pending', 'partial', 'completed', 'cancelled'] as const
export type DeliveryOrderStatus = (typeof DELIVERY_ORDER_STATUSES)[number]

export const DELIVERY_PRIORITIES = ['high', 'medium', 'low'] as const
export type DeliveryPriority = (typeof DELIVERY_PRIORITIES)[number]

export const DELIVERY_ORIGINS = ['quote', 'manual'] as const
export type DeliveryOrigin = (typeof DELIVERY_ORIGINS)[number]

export const DELIVERY_ORDER_PAGE_SIZE = 20

export interface DeliveryActor {
  id: string
  name: string | null
}

export interface DeliveryClientSummary {
  id: string
  legalName: string
  tradeName: string | null
  rfc: string
  quotePrefix: string
}

export interface DeliveryAddress {
  country: string
  state: string | null
  city: string | null
  street: string | null
  postalCode: string | null
  colonia: string | null
}

export interface DeliveryProgress {
  ordered: string
  delivered: string
}

export interface DeliveryOrder {
  id: string
  clientId: string
  origin: DeliveryOrigin
  /** Visible order number. Same value as `folio`. */
  orderNumber: string
  sourceQuoteId: string | null
  folio: string
  clientPoNumber: string | null
  status: DeliveryOrderStatus
  priority: DeliveryPriority
  startDate: string
  dueDate: string | null
  currency: Currency
  certificatePrefix: string
  progress: DeliveryProgress
  deliveryCount: number
  /** Folio of the source quote; null for manual orders. */
  sourceQuoteFolio: string | null
  cancelledAt: string | null
  cancelledByUserId: string | null
  cancelledBy: DeliveryActor | null
  createdByUserId: string | null
  createdBy: DeliveryActor | null
  updatedByUserId: string | null
  updatedBy: DeliveryActor | null
  createdAt: string
  updatedAt: string
  version: string
  client: DeliveryClientSummary
}

export interface DeliveryOrderLine {
  id: string
  position: number
  description: string
  quantityOrdered: string
  quantityDelivered: string
  quantityPending: string
  unitPrice: string
  lineTotal: string
  productAlias: string | null
  sourceQuoteItemId: string | null
}

export interface DeliveryCertificateSummary {
  id: string
  folio: string
  deliveryDate: string
  receivedBy: string | null
  senderUserId: string
  sender: DeliveryActor | null
  subtotal: string
  vatAmount: string
  total: string
  /** Sum of certificate line quantities when the detail includes them. */
  quantity: string | null
  createdAt: string
}

export interface DeliveryOrderDetail extends DeliveryOrder {
  address: DeliveryAddress
  requestedByName: string | null
  requestedByEmail: string | null
  includeVat: boolean
  vatRate: string
  /** Unit prices already carry VAT (quote with "Agregar IVA"). */
  vatIncluded: boolean
  /** Days to pay; null means no estimate. */
  paymentTermsDays: number | null
  notes: string | null
  subtotal: string
  vatAmount: string
  total: string
  lines: DeliveryOrderLine[]
  certificates: DeliveryCertificateSummary[]
}

/** Company data printed on the certificate. */
export interface CertificateIssuer {
  address: string
  phone: string
  email: string
}

export interface ValidatedBy {
  name: string
  email: string
  signedAt: string
}

export interface DeliveryCertificateLine {
  id: string
  orderItemId: string | null
  position: number
  description: string
  productAlias: string | null
  quantity: string
  unitPrice: string
  lineTotal: string
}

export interface DeliveryCertificate {
  id: string
  deliveryOrderId: string
  clientId: string
  folio: string
  certificatePrefix: string
  deliveryDate: string
  address: DeliveryAddress
  receivedBy: string | null
  senderUserId: string
  sender: DeliveryActor | null
  notes: string | null
  deliveryAddressText: string | null
  companyName: string | null
  orderedBy: string | null
  purchaseOrder: string | null
  relatedDeliveries: string | null
  validatedBy: ValidatedBy | null
  issuer: CertificateIssuer | null
  currency: Currency
  includeVat: boolean
  /** IVA incluido on the order: prices already carry VAT, show only Total. */
  vatIncluded: boolean
  vatRate: string
  subtotal: string
  vatAmount: string
  total: string
  createdByUserId: string | null
  createdBy: DeliveryActor | null
  updatedByUserId: string | null
  updatedBy: DeliveryActor | null
  createdAt: string
  updatedAt: string
  version: string
  lines: DeliveryCertificateLine[]
}

export interface DeliveryOrderList {
  items: DeliveryOrder[]
  page: number
  pageSize: number
  total: number
}

export interface DeliveryOrderGroup {
  client: DeliveryClientSummary
  orderCount: number
  orders: DeliveryOrder[]
}

export interface DeliveryOrderGroupList {
  groups: DeliveryOrderGroup[]
  page: number
  pageSize: number
  total: number
}

export interface ListDeliveryOrdersQuery {
  q?: string
  status?: DeliveryOrderStatus
  clientId?: string
  page: number
  pageSize: number
  groupBy?: 'client'
}

export interface DeliveryAddressPatch {
  country?: string
  state?: string | null
  city?: string | null
  street?: string | null
  postalCode?: string | null
  colonia?: string | null
}

export interface PatchDeliveryLinePayload {
  id: string
  description?: string
  quantity?: string
  unitPrice?: string
  productAlias?: string | null
}

export interface PatchDeliveryOrderPayload {
  clientPoNumber?: string | null
  vatIncluded?: boolean
  paymentTermsDays?: number | null
  startDate?: string
  dueDate?: string | null
  priority?: DeliveryPriority
  requestedByName?: string | null
  requestedByEmail?: string | null
  address?: DeliveryAddressPatch
  notes?: string | null
  certificatePrefix?: string
  lines?: PatchDeliveryLinePayload[]
  version?: string
}

export interface CreateDeliveryOrderPayload {
  clientId: string
  orderNumber: string
  certificatePrefix?: string
  description: string
  quantity: string
  unitPrice: string
  productAlias?: string | null
  startDate: string
  dueDate?: string | null
  requestedByName?: string | null
  requestedByEmail?: string | null
  currency?: Currency
  priority?: DeliveryPriority
  clientPoNumber?: string | null
  includeVat?: boolean
  vatRate?: string
  vatIncluded?: boolean
  paymentTermsDays?: number | null
  notes?: string | null
  address: {
    country: string
    state?: string | null
    city?: string | null
    street?: string | null
    postalCode?: string | null
    colonia?: string | null
  }
}

export interface CertificateDraftLine {
  orderItemId: string | null
  position: number
  description: string
  productAlias: string | null
  quantity: string
  unitPrice: string
  lineTotal: string
}

export interface CertificateDraft {
  deliveryDate: string
  folio: string
  purchaseOrder: string | null
  deliveryAddressText: string | null
  companyName: string | null
  orderedBy: string | null
  notes: string | null
  relatedDeliveries: string | null
  issuer: CertificateIssuer | null
  currency: Currency
  includeVat: boolean
  vatIncluded: boolean
  vatRate: string
  lines: CertificateDraftLine[]
  subtotal: string
  vatAmount: string
  total: string
}

export interface SaveCertificateLinePayload {
  orderItemId?: string | null
  quantity: string
  description?: string
  unitPrice?: string
}

export interface SaveCertificatePayload {
  deliveryDate?: string | null
  purchaseOrder?: string | null
  deliveryAddressText?: string | null
  companyName?: string | null
  orderedBy?: string | null
  notes?: string | null
  relatedDeliveries?: string | null
  lines: SaveCertificateLinePayload[]
  version?: string
}

export interface CancelDeliveryOrderPayload {
  version?: string
}

export interface CreateDeliveryLinePayload {
  orderItemId: string
  quantity: string
}

export interface CreateDeliveryPayload {
  deliveryDate?: string
  address?: DeliveryAddressPatch
  receivedBy?: string | null
  notes?: string | null
  lines: CreateDeliveryLinePayload[]
}

export function isDeliveryOrderStatus(value: string): value is DeliveryOrderStatus {
  return (DELIVERY_ORDER_STATUSES as readonly string[]).includes(value)
}

export function isDeliveryPriority(value: string): value is DeliveryPriority {
  return (DELIVERY_PRIORITIES as readonly string[]).includes(value)
}

export function canRegisterDelivery(status: DeliveryOrderStatus): boolean {
  return status === 'pending' || status === 'partial'
}

export function canCancelDeliveryOrder(order: {
  status: DeliveryOrderStatus
  deliveryCount: number
}): boolean {
  return order.deliveryCount === 0 && order.status !== 'cancelled'
}

export function certificatePrefixLocked(order: {
  deliveryCount: number
  certificates: readonly unknown[]
}): boolean {
  return order.deliveryCount > 0 || order.certificates.length > 0
}
