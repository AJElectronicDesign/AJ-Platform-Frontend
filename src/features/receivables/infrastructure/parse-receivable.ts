import type { Currency } from '@/features/clients/domain/client'
import type {
  CurrencyAmounts,
  Receivable,
  ReceivableClient,
  ReceivableDetail,
  ReceivableList,
  ReceivablePayment,
} from '@/features/receivables/domain/receivable'

export class InvalidReceivableResponseError extends Error {
  readonly code = 'invalid_response' as const

  constructor() {
    super('The server returned an invalid receivable response.')
    this.name = 'InvalidReceivableResponseError'
  }
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new InvalidReceivableResponseError()
  return value as Record<string, unknown>
}

function text(source: Record<string, unknown>, key: string): string {
  const value = source[key]
  if (typeof value !== 'string') throw new InvalidReceivableResponseError()
  return value
}

function nullableText(source: Record<string, unknown>, key: string): string | null {
  const value = source[key]
  if (value === null || value === undefined) return null
  if (typeof value !== 'string') throw new InvalidReceivableResponseError()
  return value
}

function flag(source: Record<string, unknown>, key: string): boolean {
  const value = source[key]
  if (typeof value !== 'boolean') throw new InvalidReceivableResponseError()
  return value
}

function currency(value: unknown): Currency {
  if (value === 'MXN' || value === 'USD') return value
  throw new InvalidReceivableResponseError()
}

function amounts(value: unknown): CurrencyAmounts {
  const source = record(value)
  return { MXN: text(source, 'MXN'), USD: text(source, 'USD') }
}

function client(value: unknown): ReceivableClient {
  const source = record(value)
  return { id: text(source, 'id'), legalName: text(source, 'legalName'), tradeName: nullableText(source, 'tradeName') }
}

function payment(value: unknown): ReceivablePayment {
  const source = record(value)
  return { id: text(source, 'id'), paidAt: text(source, 'paidAt'), amount: text(source, 'amount') }
}

export function parseReceivable(value: unknown): Receivable {
  const source = record(value)
  const terms = source.paymentTermsDays
  if (terms !== null && (typeof terms !== 'number' || !Number.isInteger(terms))) throw new InvalidReceivableResponseError()
  return {
    kind: source.kind === 'manual' ? 'manual' : 'order',
    orderId: text(source, 'orderId'),
    orderNumber: text(source, 'orderNumber'),
    client: client(source.client),
    currency: currency(source.currency),
    total: text(source, 'total'),
    paidAmount: text(source, 'paidAmount'),
    balance: text(source, 'balance'),
    invoiceMonth: text(source, 'invoiceMonth'),
    paymentTermsDays: terms,
    estimatedPaymentMonth: nullableText(source, 'estimatedPaymentMonth'),
    invoiceNumber: nullableText(source, 'invoiceNumber'),
    paymentComplement: nullableText(source, 'paymentComplement'),
    isPaid: flag(source, 'isPaid'),
    paidSource: source.paidSource === 'auto' || source.paidSource === 'manual' ? source.paidSource : null,
    overdue: flag(source, 'overdue'),
    createdAt: text(source, 'createdAt'),
    version: text(source, 'version'),
  }
}

export function parseReceivableList(value: unknown): ReceivableList {
  const source = record(value)
  if (!Array.isArray(source.items)) throw new InvalidReceivableResponseError()
  const totals = record(source.totals)
  return {
    items: source.items.map(parseReceivable),
    totals: { total: amounts(totals.total), owed: amounts(totals.owed) },
  }
}

export function parseReceivableEnvelope(value: unknown): ReceivableDetail {
  const source = record(record(value).receivable)
  if (!Array.isArray(source.payments)) throw new InvalidReceivableResponseError()
  return { ...parseReceivable(source), payments: source.payments.map(payment) }
}
