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

export interface DeliveryOrderRequestOptions {
  signal?: AbortSignal
}

export interface DeliveryOrderRepository {
  list(query: ListDeliveryOrdersQuery, options?: DeliveryOrderRequestOptions): Promise<DeliveryOrderList>
  listGrouped(query: ListDeliveryOrdersQuery, options?: DeliveryOrderRequestOptions): Promise<DeliveryOrderGroupList>
  get(id: string, options?: DeliveryOrderRequestOptions): Promise<DeliveryOrderDetail>
  create(body: CreateDeliveryOrderPayload): Promise<DeliveryOrderDetail>
  update(id: string, body: PatchDeliveryOrderPayload): Promise<DeliveryOrderDetail>
  cancel(id: string, body: CancelDeliveryOrderPayload): Promise<DeliveryOrderDetail>
  createDelivery(id: string, body: CreateDeliveryPayload): Promise<DeliveryCertificate>
  getDelivery(
    orderId: string,
    deliveryId: string,
    options?: DeliveryOrderRequestOptions,
  ): Promise<DeliveryCertificate>
  /** Suggested next order number for the client (0001). Not reserved. */
  nextOrderNumber(clientId: string, options?: DeliveryOrderRequestOptions): Promise<string>
  getCertificateDraft(orderId: string, options?: DeliveryOrderRequestOptions): Promise<CertificateDraft>
  createCertificate(orderId: string, body: SaveCertificatePayload): Promise<DeliveryCertificate>
  getCertificate(
    orderId: string,
    certificateId: string,
    options?: DeliveryOrderRequestOptions,
  ): Promise<DeliveryCertificate>
  updateCertificate(
    orderId: string,
    certificateId: string,
    body: SaveCertificatePayload,
  ): Promise<DeliveryCertificate>
  deleteCertificate(orderId: string, certificateId: string, version?: string): Promise<void>
}
