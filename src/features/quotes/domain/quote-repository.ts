import type { AssemblyCalculation, CalculateAssemblyBody, UsdMxnRate } from '@/features/quotes/domain/assembly'
import type { CalculateLineQuoteBody, LineQuoteCalculation } from '@/features/quotes/domain/line-quote'
import type { PreviewLocale, QuotePreview, SavePreviewBody } from '@/features/quotes/domain/preview'
import type {
  CreateQuotePayload,
  ListQuotesQuery,
  PatchQuotePayload,
  QuoteDetail,
  QuoteList,
  QuoteTransitionPayload,
  AcceptQuotePayload,
} from '@/features/quotes/domain/quote'

export interface QuoteRequestOptions {
  signal?: AbortSignal
}

export interface QuoteRepository {
  list(query: ListQuotesQuery, options?: QuoteRequestOptions): Promise<QuoteList>
  get(id: string, options?: QuoteRequestOptions): Promise<QuoteDetail>
  create(body: CreateQuotePayload): Promise<QuoteDetail>
  update(id: string, body: PatchQuotePayload): Promise<QuoteDetail>
  remove(id: string): Promise<void>
  copy(id: string): Promise<QuoteDetail>
  send(id: string, body: QuoteTransitionPayload): Promise<QuoteDetail>
  accept(id: string, body: AcceptQuotePayload): Promise<QuoteDetail>
  reject(id: string, body: QuoteTransitionPayload): Promise<QuoteDetail>
  revertToDraft(id: string, body: QuoteTransitionPayload): Promise<QuoteDetail>
  calculateAssembly(body: CalculateAssemblyBody, options?: QuoteRequestOptions): Promise<AssemblyCalculation>
  calculateLineQuote(body: CalculateLineQuoteBody, options?: QuoteRequestOptions): Promise<LineQuoteCalculation>
  usdMxn(options?: QuoteRequestOptions): Promise<UsdMxnRate>
  getPreview(id: string, locale: PreviewLocale, options?: QuoteRequestOptions): Promise<QuotePreview>
  savePreview(id: string, body: SavePreviewBody): Promise<QuotePreview>
  uploadPcbImage(quoteId: string, cardId: string, file: File): Promise<void>
  getPcbImage(quoteId: string, cardId: string, options?: QuoteRequestOptions): Promise<Blob>
  uploadLineImage(quoteId: string, lineId: string, file: File): Promise<void>
  getLineImage(quoteId: string, lineId: string, options?: QuoteRequestOptions): Promise<Blob>
  deleteLineImage(quoteId: string, lineId: string): Promise<void>
  uploadAssemblyImage(quoteId: string, file: File): Promise<void>
  getAssemblyImage(quoteId: string, options?: QuoteRequestOptions): Promise<Blob>
  deleteAssemblyImage(quoteId: string): Promise<void>
}
