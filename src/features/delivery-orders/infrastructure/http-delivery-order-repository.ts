import type {
  CancelDeliveryOrderPayload,
  CertificateDraft,
  CreateDeliveryOrderPayload,
  CreateDeliveryPayload,
  DeliveryCertificate,
  DeliveryOrderDetail,
  DeliveryOrderGroupList,
  DeliveryOrderList,
  ListDeliveryOrdersQuery,
  PatchDeliveryOrderPayload,
  SaveCertificatePayload,
} from '@/features/delivery-orders/domain/delivery-order'
import type {
  DeliveryOrderRepository,
  DeliveryOrderRequestOptions,
} from '@/features/delivery-orders/domain/delivery-order-repository'
import {
  parseCertificateDraft,
  parseCertificateEnvelope,
  parseDeliveryEnvelope,
  parseDeliveryOrderEnvelope,
  parseDeliveryOrderGroups,
  parseDeliveryOrderList,
  parseNextOrderNumber,
} from '@/features/delivery-orders/infrastructure/parse-delivery-order'
import { httpRequest } from '@/shared/infrastructure/http/http-client'

function orderPath(id: string, suffix = ''): string {
  return `/delivery-orders/${encodeURIComponent(id)}${suffix}`
}

export function deliveryOrderListPath(query: ListDeliveryOrdersQuery): string {
  const params = new URLSearchParams()
  const q = query.q?.trim()

  if (q) {
    params.set('q', q.slice(0, 100))
  }

  if (query.status) {
    params.set('status', query.status)
  }

  if (query.clientId) {
    params.set('clientId', query.clientId)
  }

  if (query.groupBy) {
    params.set('groupBy', query.groupBy)
  }

  params.set('page', String(query.page))
  params.set('pageSize', String(query.pageSize))

  return `/delivery-orders?${params.toString()}`
}

export class HttpDeliveryOrderRepository implements DeliveryOrderRepository {
  list(query: ListDeliveryOrdersQuery, options?: DeliveryOrderRequestOptions): Promise<DeliveryOrderList> {
    return httpRequest<unknown>(deliveryOrderListPath(query), { signal: options?.signal }).then(parseDeliveryOrderList)
  }

  listGrouped(query: ListDeliveryOrdersQuery, options?: DeliveryOrderRequestOptions): Promise<DeliveryOrderGroupList> {
    return httpRequest<unknown>(deliveryOrderListPath({ ...query, groupBy: 'client' }), { signal: options?.signal }).then(
      parseDeliveryOrderGroups,
    )
  }

  get(id: string, options?: DeliveryOrderRequestOptions): Promise<DeliveryOrderDetail> {
    return httpRequest<unknown>(orderPath(id), { signal: options?.signal }).then(parseDeliveryOrderEnvelope)
  }

  create(body: CreateDeliveryOrderPayload): Promise<DeliveryOrderDetail> {
    return httpRequest<unknown>('/delivery-orders', { method: 'POST', body }).then(parseDeliveryOrderEnvelope)
  }

  update(id: string, body: PatchDeliveryOrderPayload): Promise<DeliveryOrderDetail> {
    return httpRequest<unknown>(orderPath(id), { method: 'PATCH', body }).then(parseDeliveryOrderEnvelope)
  }

  cancel(id: string, body: CancelDeliveryOrderPayload): Promise<DeliveryOrderDetail> {
    return httpRequest<unknown>(orderPath(id, '/cancel'), { method: 'POST', body }).then(parseDeliveryOrderEnvelope)
  }

  createDelivery(id: string, body: CreateDeliveryPayload): Promise<DeliveryCertificate> {
    return httpRequest<unknown>(orderPath(id, '/deliveries'), { method: 'POST', body }).then(parseDeliveryEnvelope)
  }

  getDelivery(
    orderId: string,
    deliveryId: string,
    options?: DeliveryOrderRequestOptions,
  ): Promise<DeliveryCertificate> {
    return httpRequest<unknown>(orderPath(orderId, `/deliveries/${encodeURIComponent(deliveryId)}`), {
      signal: options?.signal,
    }).then(parseDeliveryEnvelope)
  }

  nextOrderNumber(clientId: string, options?: DeliveryOrderRequestOptions): Promise<string> {
    const params = new URLSearchParams({ clientId })
    return httpRequest<unknown>(`/delivery-orders/next-number?${params.toString()}`, { signal: options?.signal }).then(
      parseNextOrderNumber,
    )
  }

  getCertificateDraft(orderId: string, options?: DeliveryOrderRequestOptions): Promise<CertificateDraft> {
    return httpRequest<unknown>(orderPath(orderId, '/certificates/draft'), { signal: options?.signal }).then(
      parseCertificateDraft,
    )
  }

  createCertificate(orderId: string, body: SaveCertificatePayload): Promise<DeliveryCertificate> {
    return httpRequest<unknown>(orderPath(orderId, '/certificates'), { method: 'POST', body }).then(parseCertificateEnvelope)
  }

  getCertificate(
    orderId: string,
    certificateId: string,
    options?: DeliveryOrderRequestOptions,
  ): Promise<DeliveryCertificate> {
    return httpRequest<unknown>(orderPath(orderId, `/certificates/${encodeURIComponent(certificateId)}`), {
      signal: options?.signal,
    }).then(parseCertificateEnvelope)
  }

  updateCertificate(
    orderId: string,
    certificateId: string,
    body: SaveCertificatePayload,
  ): Promise<DeliveryCertificate> {
    return httpRequest<unknown>(orderPath(orderId, `/certificates/${encodeURIComponent(certificateId)}`), {
      method: 'PUT',
      body,
    }).then(parseCertificateEnvelope)
  }

  deleteCertificate(orderId: string, certificateId: string, version?: string): Promise<void> {
    const query = version ? `?version=${encodeURIComponent(version)}` : ''
    return httpRequest<void>(orderPath(orderId, `/certificates/${encodeURIComponent(certificateId)}${query}`), {
      method: 'DELETE',
    })
  }
}
