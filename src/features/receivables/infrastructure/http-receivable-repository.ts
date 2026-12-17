import type { ReceivableDetail, ReceivableList, SaveReceivablePayload } from '@/features/receivables/domain/receivable'
import type { ReceivableRepository, ReceivableRequestOptions } from '@/features/receivables/domain/receivable-repository'
import { parseReceivableEnvelope, parseReceivableList } from '@/features/receivables/infrastructure/parse-receivable'
import { httpRequest } from '@/shared/infrastructure/http/http-client'

function receivablePath(orderId: string): string {
  return `/receivables/${encodeURIComponent(orderId)}`
}

export class HttpReceivableRepository implements ReceivableRepository {
  list(options?: ReceivableRequestOptions): Promise<ReceivableList> {
    return httpRequest<unknown>('/receivables', { signal: options?.signal }).then(parseReceivableList)
  }

  get(orderId: string, options?: ReceivableRequestOptions): Promise<ReceivableDetail> {
    return httpRequest<unknown>(receivablePath(orderId), { signal: options?.signal }).then(parseReceivableEnvelope)
  }

  save(orderId: string, body: SaveReceivablePayload): Promise<ReceivableDetail> {
    return httpRequest<unknown>(receivablePath(orderId), { method: 'PUT', body }).then(parseReceivableEnvelope)
  }
}
