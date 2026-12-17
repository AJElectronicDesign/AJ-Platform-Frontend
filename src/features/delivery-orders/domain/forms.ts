import type { Currency } from '@/features/clients/domain/client'
import type {
  CertificateDraft,
  CertificateDraftLine,
  CreateDeliveryOrderPayload,
  DeliveryCertificate,
  DeliveryOrderDetail,
  DeliveryPriority,
  PatchDeliveryLinePayload,
  SaveCertificatePayload,
} from '@/features/delivery-orders/domain/delivery-order'
import { isDeliveryPriority } from '@/features/delivery-orders/domain/delivery-order'
import { isCertificatePrefix } from '@/features/delivery-orders/domain/validation'
import { EXACT_SCALE, formatEntryDecimal, formatScaled, parseExact } from '@/features/quotes/domain/money'

export interface ManualOrderForm {
  clientId: string
  orderNumber: string
  certificatePrefix: string
  description: string
  quantity: string
  unitPrice: string
  productAlias: string
  startDate: string
  dueDate: string
  requestedByName: string
  requestedByEmail: string
  currency: '' | Currency
  priority: string
  country: string
  state: string
  city: string
  street: string
  postalCode: string
  colonia: string
  clientPoNumber: string
  vatIncluded: boolean
  paymentTermsDays: string
}

export interface CertificateLineForm {
  key: string
  orderItemId: string | null
  description: string
  quantity: string
  unitPrice: string
}

export interface CertificateFormValues {
  deliveryDate: string
  folio: string
  purchaseOrder: string
  deliveryAddressText: string
  companyName: string
  orderedBy: string
  notes: string
  relatedDeliveries: string
  lines: CertificateLineForm[]
}

export type FormIssueKey =
  | 'required'
  | 'orderNumber'
  | 'prefix'
  | 'description'
  | 'quantity'
  | 'unitPrice'
  | 'date'
  | 'dueBeforeStart'
  | 'priority'
  | 'country'
  | 'tooLong'
  | 'atLeastOneLine'
  | 'duplicateLine'
  | 'wholeQuantity'
  | 'paymentTerms'

export interface FormIssue {
  path: string
  key: FormIssueKey
}

const DATE = /^\d{4}-\d{2}-\d{2}$/

function isIsoDate(value: string): boolean {
  if (!DATE.test(value)) return false
  const year = Number(value.slice(0, 4))
  const month = Number(value.slice(5, 7))
  const day = Number(value.slice(8, 10))
  const utc = new Date(Date.UTC(year, month - 1, day))
  return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day
}

function clearable(value: string): string | null {
  const trimmed = value.trim()
  return trimmed.length === 0 ? null : trimmed
}

/** "5.0" → "5". Call after isWholeQuantity. */
function wholePart(raw: string): string {
  return raw.trim().split('.')[0] ?? ''
}

/** Same number regardless of trailing zeros ("10.00" vs "10.0000"). */
function sameDecimal(left: string, right: string): boolean {
  const a = parseExact(left.trim())
  const b = parseExact(right.trim())
  return a != null && b != null ? a === b : left.trim() === right.trim()
}

function moneyDecimal(raw: string, scale: number): boolean {
  const exact = parseExact(raw.trim())
  if (exact == null || exact < 0n) return false
  const fraction = raw.trim().split('.')[1] ?? ''
  return fraction.length <= scale
}

/** Delivered pieces: whole number greater than zero. "5" and "5.0" pass, "1.5" does not. */
export function isWholeQuantity(raw: string): boolean {
  const trimmed = raw.trim()
  if (!/^\d+(\.0+)?$/.test(trimmed)) return false
  return BigInt(trimmed.split('.')[0] ?? '0') > 0n
}

/** 100.0000 → 100, 2.5000 → 2.5. Text only, no rounding. */
export function compactQuantity(value: string): string {
  const trimmed = value.trim()
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return trimmed
  return trimmed.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
}

function sumExact(values: readonly string[]): bigint | null {
  let total = 0n
  for (const value of values) {
    const exact = parseExact(value)
    if (exact == null) return null
    total += exact
  }
  return total
}

/**
 * Progress note "X/Y": pieces of the order delivered before this certificate
 * plus the order lines of this certificate, over the order total. Free lines
 * do not count. Null while a quantity is not a number yet.
 */
export function certificateProgressNote(input: {
  ordered: string
  deliveredBefore: string
  lines: readonly { orderItemId: string | null; quantity: string }[]
}): string | null {
  const before = parseExact(input.deliveredBefore)
  const ordered = parseExact(input.ordered)
  const current = sumExact(input.lines.filter((line) => line.orderItemId).map((line) => line.quantity))
  if (before == null || ordered == null || current == null) return null
  const delivered = compactQuantity(formatScaled(before + current, EXACT_SCALE))
  return `${delivered}/${compactQuantity(formatScaled(ordered, EXACT_SCALE))}`
}

/** Quantities of order lines in a stored certificate. */
export function orderLineQuantity(lines: readonly { orderItemId: string | null; quantity: string }[]): string {
  const total = sumExact(lines.filter((line) => line.orderItemId).map((line) => line.quantity)) ?? 0n
  return formatScaled(total, EXACT_SCALE)
}

export function subtractQuantity(left: string, right: string): string {
  const a = parseExact(left) ?? 0n
  const b = parseExact(right) ?? 0n
  const diff = a - b
  return formatScaled(diff < 0n ? 0n : diff, EXACT_SCALE)
}

/** "" → null, "60" → 60, anything outside 0–365 or not whole → undefined (invalid). */
export function parsePaymentTerms(raw: string): number | null | undefined {
  const trimmed = raw.trim()
  if (!trimmed) return null
  if (!/^\d{1,3}$/.test(trimmed)) return undefined
  const days = Number(trimmed)
  return days <= 365 ? days : undefined
}

export function emptyManualOrder(clientId = ''): ManualOrderForm {
  return {
    clientId,
    orderNumber: '',
    certificatePrefix: '',
    description: '',
    quantity: '',
    unitPrice: '',
    productAlias: '',
    startDate: '',
    dueDate: '',
    requestedByName: '',
    requestedByEmail: '',
    currency: '',
    priority: 'medium',
    country: 'MX',
    state: '',
    city: '',
    street: '',
    postalCode: '',
    colonia: '',
    clientPoNumber: '',
    vatIncluded: false,
    paymentTermsDays: '',
  }
}

export function validateManualOrder(
  input: ManualOrderForm,
): { ok: true; payload: CreateDeliveryOrderPayload } | { ok: false; issues: FormIssue[] } {
  const issues: FormIssue[] = []
  const clientId = input.clientId.trim()
  const orderNumber = input.orderNumber.trim()
  const description = input.description.trim()
  const quantity = input.quantity.trim()
  const unitPrice = input.unitPrice.trim()
  const startDate = input.startDate.trim()
  const dueDate = input.dueDate.trim()
  const country = input.country.trim().toUpperCase()
  const prefix = input.certificatePrefix.trim().toUpperCase()

  if (!clientId) issues.push({ path: 'clientId', key: 'required' })
  if (!orderNumber || orderNumber.length > 50) issues.push({ path: 'orderNumber', key: 'orderNumber' })
  if (prefix && !isCertificatePrefix(prefix)) issues.push({ path: 'certificatePrefix', key: 'prefix' })
  if (!description || description.length > 500) issues.push({ path: 'description', key: 'description' })
  if (!isWholeQuantity(quantity)) issues.push({ path: 'quantity', key: 'wholeQuantity' })
  if (!moneyDecimal(unitPrice, 4)) issues.push({ path: 'unitPrice', key: 'unitPrice' })
  if (!isIsoDate(startDate)) issues.push({ path: 'startDate', key: 'date' })
  if (dueDate && !isIsoDate(dueDate)) issues.push({ path: 'dueDate', key: 'date' })
  if (isIsoDate(startDate) && isIsoDate(dueDate) && dueDate < startDate) {
    issues.push({ path: 'dueDate', key: 'dueBeforeStart' })
  }
  if (!isDeliveryPriority(input.priority)) issues.push({ path: 'priority', key: 'priority' })
  if (!/^[A-Z]{2}$/.test(country)) issues.push({ path: 'address.country', key: 'country' })
  if (input.state.trim().length > 120) issues.push({ path: 'address.state', key: 'tooLong' })
  if (input.city.trim().length > 120) issues.push({ path: 'address.city', key: 'tooLong' })
  if (input.street.trim().length > 500) issues.push({ path: 'address.street', key: 'tooLong' })
  if (input.postalCode.trim().length > 10) issues.push({ path: 'address.postalCode', key: 'tooLong' })
  if (input.colonia.trim().length > 120) issues.push({ path: 'address.colonia', key: 'tooLong' })
  if (input.requestedByName.trim().length > 200) issues.push({ path: 'requestedByName', key: 'tooLong' })
  if (input.requestedByEmail.trim().length > 200) issues.push({ path: 'requestedByEmail', key: 'tooLong' })
  if (input.productAlias.trim().length > 120) issues.push({ path: 'productAlias', key: 'tooLong' })
  if (input.clientPoNumber.trim().length > 80) issues.push({ path: 'clientPoNumber', key: 'tooLong' })
  const terms = parsePaymentTerms(input.paymentTermsDays)
  if (terms === undefined) issues.push({ path: 'paymentTermsDays', key: 'paymentTerms' })

  if (issues.length > 0 || !isDeliveryPriority(input.priority)) {
    return { ok: false, issues }
  }

  const payload: CreateDeliveryOrderPayload = {
    clientId,
    orderNumber,
    description,
    quantity: wholePart(quantity),
    unitPrice,
    startDate,
    priority: input.priority,
    address: {
      country,
      state: clearable(input.state),
      city: clearable(input.city),
      street: clearable(input.street),
      postalCode: clearable(input.postalCode),
      colonia: clearable(input.colonia),
    },
  }

  if (prefix) payload.certificatePrefix = prefix
  const alias = clearable(input.productAlias)
  if (alias) payload.productAlias = alias
  if (dueDate) payload.dueDate = dueDate
  const name = clearable(input.requestedByName)
  if (name) payload.requestedByName = name
  const email = clearable(input.requestedByEmail)
  if (email) payload.requestedByEmail = email
  if (input.currency === 'MXN' || input.currency === 'USD') payload.currency = input.currency
  const po = clearable(input.clientPoNumber)
  if (po) payload.clientPoNumber = po
  if (input.vatIncluded) payload.vatIncluded = true
  if (terms != null) payload.paymentTermsDays = terms

  return { ok: true, payload }
}

export function draftToForm(draft: CertificateDraft): CertificateFormValues {
  return {
    deliveryDate: draft.deliveryDate,
    folio: draft.folio,
    purchaseOrder: draft.purchaseOrder ?? '',
    deliveryAddressText: draft.deliveryAddressText ?? '',
    companyName: draft.companyName ?? '',
    orderedBy: draft.orderedBy ?? '',
    notes: draft.notes ?? '',
    relatedDeliveries: draft.relatedDeliveries ?? '',
    lines: draft.lines.map(draftLineToForm),
  }
}

function draftLineToForm(line: CertificateDraftLine): CertificateLineForm {
  return {
    key: line.orderItemId ?? crypto.randomUUID(),
    orderItemId: line.orderItemId,
    description: line.description,
    quantity: compactQuantity(line.quantity),
    unitPrice: formatEntryDecimal(line.unitPrice),
  }
}

export function certificateToForm(certificate: DeliveryCertificate): CertificateFormValues {
  return {
    deliveryDate: certificate.deliveryDate,
    folio: certificate.folio,
    purchaseOrder: certificate.purchaseOrder ?? '',
    deliveryAddressText: certificate.deliveryAddressText ?? '',
    companyName: certificate.companyName ?? '',
    orderedBy: certificate.orderedBy ?? certificate.receivedBy ?? '',
    notes: certificate.notes ?? '',
    relatedDeliveries: certificate.relatedDeliveries ?? '',
    lines: certificate.lines
      .slice()
      .sort((left, right) => left.position - right.position)
      .map((line) => ({
        key: line.id,
        orderItemId: line.orderItemId,
        description: line.description,
        quantity: compactQuantity(line.quantity),
        unitPrice: formatEntryDecimal(line.unitPrice),
      })),
  }
}

export function emptyCertificateLine(): CertificateLineForm {
  return {
    key: crypto.randomUUID(),
    orderItemId: null,
    description: '',
    quantity: '',
    unitPrice: '',
  }
}

export function validateCertificateForm(
  input: CertificateFormValues,
  version?: string,
): { ok: true; payload: SaveCertificatePayload } | { ok: false; issues: FormIssue[] } {
  const issues: FormIssue[] = []
  const deliveryDate = input.deliveryDate.trim()

  if (!isIsoDate(deliveryDate)) issues.push({ path: 'deliveryDate', key: 'date' })
  if (input.purchaseOrder.trim().length > 80) issues.push({ path: 'purchaseOrder', key: 'tooLong' })
  if (input.deliveryAddressText.trim().length > 600) issues.push({ path: 'deliveryAddressText', key: 'tooLong' })
  if (input.companyName.trim().length > 300) issues.push({ path: 'companyName', key: 'tooLong' })
  if (input.orderedBy.trim().length > 200) issues.push({ path: 'orderedBy', key: 'tooLong' })
  if (input.notes.trim().length > 2000) issues.push({ path: 'notes', key: 'tooLong' })
  if (input.relatedDeliveries.trim().length > 2000) issues.push({ path: 'relatedDeliveries', key: 'tooLong' })
  if (input.lines.length === 0) issues.push({ path: 'lines', key: 'atLeastOneLine' })

  const seen = new Set<string>()
  input.lines.forEach((line, index) => {
    const description = line.description.trim()
    if (!description || description.length > 500) {
      issues.push({ path: `lines.${index}.description`, key: 'description' })
    }
    if (!isWholeQuantity(line.quantity)) {
      issues.push({ path: `lines.${index}.quantity`, key: 'wholeQuantity' })
    }
    if (!moneyDecimal(line.unitPrice, 4)) {
      issues.push({ path: `lines.${index}.unitPrice`, key: 'unitPrice' })
    }
    if (line.orderItemId) {
      if (seen.has(line.orderItemId)) {
        issues.push({ path: `lines.${index}.orderItemId`, key: 'duplicateLine' })
      }
      seen.add(line.orderItemId)
    }
  })

  if (issues.length > 0) return { ok: false, issues }

  return {
    ok: true,
    payload: {
      deliveryDate,
      purchaseOrder: clearable(input.purchaseOrder),
      deliveryAddressText: clearable(input.deliveryAddressText),
      companyName: clearable(input.companyName),
      orderedBy: clearable(input.orderedBy),
      notes: clearable(input.notes),
      relatedDeliveries: clearable(input.relatedDeliveries),
      lines: input.lines.map((line) => ({
        ...(line.orderItemId ? { orderItemId: line.orderItemId } : {}),
        quantity: wholePart(line.quantity),
        description: line.description.trim(),
        unitPrice: line.unitPrice.trim(),
      })),
      ...(version ? { version } : {}),
    },
  }
}

export interface OrderLineEdit {
  id: string
  description: string
  quantity: string
  unitPrice: string
  productAlias: string
}

export function orderLinesToEdit(order: DeliveryOrderDetail): OrderLineEdit[] {
  return order.lines
    .slice()
    .sort((left, right) => left.position - right.position)
    .map((line) => ({
      id: line.id,
      description: line.description,
      quantity: compactQuantity(line.quantityOrdered),
      unitPrice: formatEntryDecimal(line.unitPrice),
      productAlias: line.productAlias ?? '',
    }))
}

export function validateEditedLines(
  order: DeliveryOrderDetail,
  lines: readonly OrderLineEdit[],
): { ok: true; lines: PatchDeliveryLinePayload[] } | { ok: false; issues: FormIssue[] } {
  const issues: FormIssue[] = []
  const payload: PatchDeliveryLinePayload[] = []
  const baseline = new Map(order.lines.map((line) => [line.id, line]))

  lines.forEach((line, index) => {
    const current = baseline.get(line.id)
    if (!current) return
    const description = line.description.trim()
    if (!description || description.length > 500) issues.push({ path: `lines.${index}.description`, key: 'description' })
    if (!isWholeQuantity(line.quantity)) issues.push({ path: `lines.${index}.quantity`, key: 'wholeQuantity' })
    if (!moneyDecimal(line.unitPrice, 4)) issues.push({ path: `lines.${index}.unitPrice`, key: 'unitPrice' })
    if (line.productAlias.trim().length > 120) issues.push({ path: `lines.${index}.productAlias`, key: 'tooLong' })
    if (issues.some((issue) => issue.path.startsWith(`lines.${index}.`))) return

    const patch: PatchDeliveryLinePayload = { id: line.id }
    let changed = false
    if (description !== current.description) {
      patch.description = description
      changed = true
    }
    if (!sameDecimal(line.quantity, current.quantityOrdered)) {
      patch.quantity = wholePart(line.quantity)
      changed = true
    }
    if (!sameDecimal(line.unitPrice, current.unitPrice)) {
      patch.unitPrice = line.unitPrice.trim()
      changed = true
    }
    const alias = clearable(line.productAlias)
    if ((alias ?? '') !== (current.productAlias ?? '')) {
      patch.productAlias = alias
      changed = true
    }
    if (changed) payload.push(patch)
  })

  if (issues.length > 0) return { ok: false, issues }
  return { ok: true, lines: payload }
}

export function isCurrency(value: string): value is Currency {
  return value === 'MXN' || value === 'USD'
}

export function isPriority(value: string): value is DeliveryPriority {
  return isDeliveryPriority(value)
}
