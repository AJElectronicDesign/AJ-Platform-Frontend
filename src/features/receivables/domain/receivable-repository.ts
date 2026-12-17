import type {
  CreateManualReceivablePayload,
  LinkManualReceivablePayload,
  ReceivableDetail,
  ReceivableList,
  SaveReceivablePayload,
} from '@/features/receivables/domain/receivable'

export interface ReceivableRequestOptions {
  signal?: AbortSignal
}

export interface ReceivableRepository {
  list(options?: ReceivableRequestOptions): Promise<ReceivableList>
  get(orderId: string, options?: ReceivableRequestOptions): Promise<ReceivableDetail>
  save(orderId: string, body: SaveReceivablePayload): Promise<ReceivableDetail>
  createManual(body: CreateManualReceivablePayload): Promise<ReceivableDetail>
  getManual(id: string, options?: ReceivableRequestOptions): Promise<ReceivableDetail>
  saveManual(id: string, body: SaveReceivablePayload): Promise<ReceivableDetail>
  linkManual(id: string, body: LinkManualReceivablePayload): Promise<ReceivableDetail>
}
