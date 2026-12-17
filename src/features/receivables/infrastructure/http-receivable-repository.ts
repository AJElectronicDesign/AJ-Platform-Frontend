import type {
  CreateManualReceivablePayload,
  LinkManualReceivablePayload,
  ReceivableDetail,
  ReceivableList,
  SaveReceivablePayload,
} from '@/features/receivables/domain/receivable'
import type { ReceivableRepository, ReceivableRequestOptions } from '@/features/receivables/domain/receivable-repository'
import { parseReceivableEnvelope, parseReceivableList } from '@/features/receivables/infrastructure/parse-receivable'
import { httpRequest } from '@/shared/infrastructure/http/http-client'

function receivablePath(orderId: string): string {
  return `/receivables/${encodeURIComponent(orderId)}`
}

function manualPath(id: string): string {
  return `/receivables/manual/${encodeURIComponent(id)}`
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

  createManual(body: CreateManualReceivablePayload): Promise<ReceivableDetail> {
    return httpRequest<unknown>('/receivables/manual', { method: 'POST', body }).then(parseReceivableEnvelope)
  }

  getManual(id: string, options?: ReceivableRequestOptions): Promise<ReceivableDetail> {
    return httpRequest<unknown>(manualPath(id), { signal: options?.signal }).then(parseReceivableEnvelope)
  }

  saveManual(id: string, body: SaveReceivablePayload): Promise<ReceivableDetail> {
    return httpRequest<unknown>(manualPath(id), { method: 'PUT', body }).then(parseReceivableEnvelope)
  }

  linkManual(id: string, body: LinkManualReceivablePayload): Promise<ReceivableDetail> {
    return httpRequest<unknown>(`${manualPath(id)}/link`, { method: 'POST', body }).then(parseReceivableEnvelope)
  }
}
