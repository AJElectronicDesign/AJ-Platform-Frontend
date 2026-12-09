import type { AssemblyCalculation, CalculateAssemblyBody, UsdMxnRate } from '@/features/quotes/domain/assembly'
import type { CalculateLineQuoteBody, LineQuoteCalculation } from '@/features/quotes/domain/line-quote'
import type {
  CreateQuotePayload,
  ListQuotesQuery,
  PatchQuotePayload,
  AcceptQuotePayload,
  QuoteDetail,
  QuoteList,
  QuoteTransitionPayload,
} from '@/features/quotes/domain/quote'
import type { QuoteRepository, QuoteRequestOptions } from '@/features/quotes/domain/quote-repository'
import type { PreviewLocale, QuotePreview, SavePreviewBody } from '@/features/quotes/domain/preview'
import {
  parseAssemblyCalculation,
  parseLineQuoteCalculation,
  parseQuoteEnvelope,
  parseQuoteList,
  parseQuotePreview,
  parseUsdMxnRate,
} from '@/features/quotes/infrastructure/parse-quote'
import { httpRequest } from '@/shared/infrastructure/http/http-client'

function quotePath(id: string, suffix = ''): string {
  return `/quotes/${encodeURIComponent(id)}${suffix}`
}

export function quoteListPath(query: ListQuotesQuery): string {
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

  if (query.type) {
    params.set('type', query.type)
  }

  params.set('page', String(query.page))
  params.set('pageSize', String(query.pageSize))

  return `/quotes?${params.toString()}`
}

export class HttpQuoteRepository implements QuoteRepository {
  list(query: ListQuotesQuery, options?: QuoteRequestOptions): Promise<QuoteList> {
    return httpRequest<unknown>(quoteListPath(query), { signal: options?.signal }).then(parseQuoteList)
  }

  get(id: string, options?: QuoteRequestOptions): Promise<QuoteDetail> {
    return httpRequest<unknown>(quotePath(id), { signal: options?.signal }).then(parseQuoteEnvelope)
  }

  create(body: CreateQuotePayload): Promise<QuoteDetail> {
    return httpRequest<unknown>('/quotes', { method: 'POST', body }).then(parseQuoteEnvelope)
  }

  update(id: string, body: PatchQuotePayload): Promise<QuoteDetail> {
    return httpRequest<unknown>(quotePath(id), { method: 'PATCH', body }).then(parseQuoteEnvelope)
  }

  async remove(id: string): Promise<void> {
    await httpRequest(quotePath(id), { method: 'DELETE' })
  }

  copy(id: string): Promise<QuoteDetail> {
    return httpRequest<unknown>(quotePath(id, '/copy'), { method: 'POST' }).then(parseQuoteEnvelope)
  }

  send(id: string, body: QuoteTransitionPayload): Promise<QuoteDetail> {
    return httpRequest<unknown>(quotePath(id, '/send'), { method: 'POST', body }).then(parseQuoteEnvelope)
  }

  accept(id: string, body: AcceptQuotePayload): Promise<QuoteDetail> {
    return httpRequest<unknown>(quotePath(id, '/accept'), { method: 'POST', body }).then(parseQuoteEnvelope)
  }

  reject(id: string, body: QuoteTransitionPayload): Promise<QuoteDetail> {
    return httpRequest<unknown>(quotePath(id, '/reject'), { method: 'POST', body }).then(parseQuoteEnvelope)
  }

  revertToDraft(id: string, body: QuoteTransitionPayload): Promise<QuoteDetail> {
    return httpRequest<unknown>(quotePath(id, '/revert-to-draft'), { method: 'POST', body }).then(
      parseQuoteEnvelope,
    )
  }

  calculateAssembly(body: CalculateAssemblyBody, options?: QuoteRequestOptions): Promise<AssemblyCalculation> {
    return httpRequest<unknown>('/quotes/assembly/calculate', {
      method: 'POST',
      body,
      signal: options?.signal,
    }).then(parseAssemblyCalculation)
  }

  calculateLineQuote(body: CalculateLineQuoteBody, options?: QuoteRequestOptions): Promise<LineQuoteCalculation> {
    return httpRequest<unknown>('/quotes/line-quote/calculate', {
      method: 'POST',
      body,
      signal: options?.signal,
    }).then(parseLineQuoteCalculation)
  }

  usdMxn(options?: QuoteRequestOptions): Promise<UsdMxnRate> {
    return httpRequest<unknown>('/exchange-rates/usd-mxn', { signal: options?.signal }).then(parseUsdMxnRate)
  }

  getPreview(id: string, locale: PreviewLocale, options?: QuoteRequestOptions): Promise<QuotePreview> {
    return httpRequest<unknown>(`${quotePath(id, '/preview')}?locale=${locale}`, { signal: options?.signal }).then(
      (body) => parseQuotePreview((body as { preview: unknown }).preview),
    )
  }

  savePreview(id: string, body: SavePreviewBody): Promise<QuotePreview> {
    return httpRequest<unknown>(quotePath(id, '/preview'), { method: 'PUT', body }).then((payload) =>
      parseQuotePreview((payload as { preview: unknown }).preview),
    )
  }

  async uploadPcbImage(quoteId: string, cardId: string, file: File): Promise<void> {
    const body = new FormData()
    body.append('file', file)
    await httpRequest(quotePath(quoteId, `/cards/${encodeURIComponent(cardId)}/pcb-image`), {
      method: 'PUT',
      body,
    })
  }

  getPcbImage(quoteId: string, cardId: string, options?: QuoteRequestOptions): Promise<Blob> {
    return httpRequest<Blob>(quotePath(quoteId, `/cards/${encodeURIComponent(cardId)}/pcb-image`), {
      responseType: 'blob',
      signal: options?.signal,
    })
  }

  async uploadLineImage(quoteId: string, lineId: string, file: File): Promise<void> {
    const body = new FormData()
    body.append('file', file)
    await httpRequest(quotePath(quoteId, `/lines/${encodeURIComponent(lineId)}/image`), {
      method: 'PUT',
      body,
    })
  }

  getLineImage(quoteId: string, lineId: string, options?: QuoteRequestOptions): Promise<Blob> {
    return httpRequest<Blob>(quotePath(quoteId, `/lines/${encodeURIComponent(lineId)}/image`), {
      responseType: 'blob',
      signal: options?.signal,
    })
  }

  async deleteLineImage(quoteId: string, lineId: string): Promise<void> {
    await httpRequest(quotePath(quoteId, `/lines/${encodeURIComponent(lineId)}/image`), { method: 'DELETE' })
  }

  async uploadAssemblyImage(quoteId: string, file: File): Promise<void> {
    const body = new FormData()
    body.append('file', file)
    await httpRequest(quotePath(quoteId, '/assembly/image'), { method: 'PUT', body })
  }

  getAssemblyImage(quoteId: string, options?: QuoteRequestOptions): Promise<Blob> {
    return httpRequest<Blob>(quotePath(quoteId, '/assembly/image'), {
      responseType: 'blob',
      signal: options?.signal,
    })
  }

  async deleteAssemblyImage(quoteId: string): Promise<void> {
    await httpRequest(quotePath(quoteId, '/assembly/image'), { method: 'DELETE' })
  }
}
