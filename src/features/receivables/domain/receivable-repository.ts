import type { ReceivableDetail, ReceivableList, SaveReceivablePayload } from '@/features/receivables/domain/receivable'

export interface ReceivableRequestOptions {
  signal?: AbortSignal
}

export interface ReceivableRepository {
  list(options?: ReceivableRequestOptions): Promise<ReceivableList>
  get(orderId: string, options?: ReceivableRequestOptions): Promise<ReceivableDetail>
  save(orderId: string, body: SaveReceivablePayload): Promise<ReceivableDetail>
}
