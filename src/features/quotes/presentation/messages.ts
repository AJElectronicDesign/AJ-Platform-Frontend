import type { MappedQuoteError } from '@/features/quotes/domain/map-quote-error'
import type { QuoteValidationIssue } from '@/features/quotes/domain/validation'
import type { QuotesCatalog } from '@/shared/i18n/types'

export function validationMessage(
  copy: QuotesCatalog['validation'],
  issue: QuoteValidationIssue,
): string {
  return copy[issue.key]
}

export function issuesToFieldErrors(
  copy: QuotesCatalog['validation'],
  issues: readonly QuoteValidationIssue[],
): Record<string, string> {
  const errors: Record<string, string> = {}

  for (const issue of issues) {
    if (!errors[issue.path]) {
      errors[issue.path] = validationMessage(copy, issue)
    }
  }

  return errors
}

function codeMessage(copy: QuotesCatalog, code: string): string | null {
  switch (code) {
    case 'QUOTE_FOLIO_EXISTS':
      return copy.errors.folioExists
    case 'CLIENT_INACTIVE':
      return copy.errors.clientInactive
    case 'QUOTE_EMPTY':
      return copy.errors.empty
    case 'QUOTE_EXPIRED':
      return copy.errors.expired
    default:
      return null
  }
}

function detailCodeMessage(copy: QuotesCatalog, code: string): string | null {
  if (Object.prototype.hasOwnProperty.call(copy.detailCodes, code)) {
    return copy.detailCodes[code as keyof QuotesCatalog['detailCodes']]
  }

  return null
}

export function quoteApiFieldPath(path: string): string {
  const line = /^lineQuote\.lines\.(\d+)\.(description|quantity|unitPrice)$/.exec(path)
  if (line) return `items.${line[1]}.${line[2]}`
  switch (path) {
    case 'lineQuote.usdSellRate':
    case 'lineQuote.exchangeRateDate':
      return 'exchangeRate'
    case 'lineQuote.usdBuyRate':
      return 'usdBuyRate'
    case 'lineQuote.issuedOn':
      return 'issuedOn'
    case 'lineQuote.deliveryDays':
      return 'deliveryTime'
    case 'lineQuote.isrFactor':
      return 'isrFactor'
    case 'lineQuote.ajFactor':
      return 'ajFactor'
    case 'lineQuote.addVat':
      return 'addVat'
    default:
      return path
  }
}

export function mappedToFieldErrors(
  copy: QuotesCatalog,
  mapped: MappedQuoteError,
): Record<string, string> {
  const errors: Record<string, string> = {}

  for (const [path, code] of Object.entries(mapped.fieldDetailCodes)) {
    const field = quoteApiFieldPath(path)
    errors[field] = detailCodeMessage(copy, code) ?? copy.detailCodes.UNKNOWN_DETAIL
  }

  for (const [path, code] of Object.entries(mapped.fieldCodes)) {
    const field = quoteApiFieldPath(path)
    if (errors[field]) {
      continue
    }

    const message = codeMessage(copy, code)

    if (message) {
      errors[field] = message
    }
  }

  for (const path of Object.keys(mapped.fieldMessages)) {
    const field = quoteApiFieldPath(path)
    if (!errors[field]) {
      errors[field] = copy.detailCodes.UNKNOWN_DETAIL
    }
  }

  return errors
}

export function quoteBannerMessage(copy: QuotesCatalog, mapped: MappedQuoteError): string | null {
  switch (mapped.bannerCode) {
    case 'version_conflict':
      return copy.errors.versionConflict
    case 'network':
      return copy.errors.network
    case 'forbidden':
      return copy.errors.forbidden
    case 'not_found':
      return copy.errors.notFound
    case 'client_not_found':
      return copy.errors.clientNotFound
    case 'unknown':
      return copy.errors.unknown
    case 'client_inactive':
      return copy.errors.clientInactive
    case 'not_editable':
      return copy.errors.notEditable
    case 'not_deletable':
      return copy.errors.notDeletable
    case 'empty':
      return copy.errors.empty
    case 'expired':
      return copy.errors.expired
    case 'invalid_transition':
      return copy.errors.invalidTransition
    case 'folio_exists':
      return copy.errors.folioExists
    case 'concurrent_update':
      return copy.errors.concurrentUpdate
    case 'has_delivery_order':
      return copy.errors.hasDeliveryOrder
    case 'certificate_prefix_invalid':
      return copy.errors.certificatePrefixInvalid
    case 'certificate_prefix_taken':
      return copy.errors.certificatePrefixTaken
    case 'order_folio_exists':
      return copy.errors.orderFolioExists
    case 'exchange_unavailable':
      return copy.errors.exchangeUnavailable
    case 'validation':
      return copy.errors.validation
    case null:
      return null
    default:
      return copy.errors.unknown
  }
}

export const QUOTE_FIELD_ORDER = [
  'clientId',
  'type',
  'projectName',
  'requestedByContactId',
  'requestedByName',
  'requestedByEmail',
  'attentionTo',
  'currency',
  'exchangeRate',
  'usdBuyRate',
  'issuedOn',
  'deliveryTime',
  'isrFactor',
  'ajFactor',
  'validUntil',
  'notes',
  'vatRate',
  'items',
] as const

export function quoteFieldId(path: string): string {
  return `quote-${path.replaceAll('.', '-')}`
}

export function focusFirstQuoteField(errors: Record<string, string>): boolean {
  const first =
    QUOTE_FIELD_ORDER.find((path) => errors[path]) ??
    Object.keys(errors).find((path) => path !== 'version' && path !== 'status')

  if (!first) {
    return false
  }

  const element = document.getElementById(quoteFieldId(first))
  if (!element) return false
  element.scrollIntoView({ block: 'center' })
  element.focus()
  return true
}
