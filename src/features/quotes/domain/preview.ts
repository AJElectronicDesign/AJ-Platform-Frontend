import type { PaymentTerms } from '@/features/quotes/domain/assembly'

export const PREVIEW_KINDS = ['components', 'pcb', 'assembly', 'shipping', 'custom'] as const
export type PreviewKind = (typeof PREVIEW_KINDS)[number]

export const PREVIEW_LOCALES = ['es', 'en'] as const
export type PreviewLocale = (typeof PREVIEW_LOCALES)[number]

export interface PreviewRow {
  position: number
  kind: PreviewKind
  cardId: string | null
  description: string
  quantity: string
  unitPrice: string
  lineTotal: string
}

export interface PreviewRowInput {
  kind: PreviewKind
  cardId: string | null
  description: string
  quantity: string
  unitPrice: string
}

export interface PreviewIssuer {
  legalName: string
  address: string
  phone: string
  email: string
}

export interface QuotePreview {
  persisted: boolean
  locale: PreviewLocale
  issuedOn: string
  /** Null when calculate builds a preview before a city is known. */
  city: string | null
  /** Null on calculate: the live request has no saved project name. */
  projectName: string | null
  companyName: string | null
  attentionTo: string | null
  requestedByName: string | null
  requestedByEmail: string | null
  paymentTerms: PaymentTerms
  notes: string | null
  addVat: boolean
  showVatBreakdown: boolean
  rows: PreviewRow[]
  subtotal: string
  vatAmount: string
  total: string
  signedByName: string | null
  signedByEmail: string | null
  signedAt: string | null
  issuer: PreviewIssuer
}

export interface SavePreviewBody {
  locale: PreviewLocale
  issuedOn: string
  city: string
  projectName: string
  companyName: string
  attentionTo: string
  requestedByName: string | null
  requestedByEmail: string | null
  paymentTerms: PaymentTerms
  notes: string | null
  addVat: boolean
  rows: PreviewRowInput[]
  signedByName?: string | null
  signedByEmail?: string | null
  signedAt?: string | null
}

export function isPreviewKind(value: string): value is PreviewKind {
  return (PREVIEW_KINDS as readonly string[]).includes(value)
}

export function isPreviewLocale(value: string): value is PreviewLocale {
  return value === 'es' || value === 'en'
}

/**
 * Row priced by a calculator: an assembly section, or a service/project line
 * (custom with the line id in cardId). Its quantity and unit cost are edited in
 * the calculator; the preview only edits the description. Shipping and rows
 * added with "Agregar fila" stay free.
 */
export function isCalcRow(row: Pick<PreviewRow, 'kind' | 'cardId'>): boolean {
  if (row.kind === 'components' || row.kind === 'pcb' || row.kind === 'assembly') return true
  return row.kind === 'custom' && row.cardId != null
}
