import type { Currency } from '@/features/clients/domain/client'
import { formatScaled, parseExact } from '@/features/quotes/domain/money'

export type ReceivableKind = 'order' | 'manual'

export interface ReceivableClient {
  id: string
  legalName: string
  tradeName: string | null
}

export interface ReceivablePayment {
  id: string
  paidAt: string
  amount: string
}

export interface Receivable {
  kind: ReceivableKind
  orderId: string
  orderNumber: string
  client: ReceivableClient
  currency: Currency
  total: string
  paidAmount: string
  balance: string
  /** YYYY-MM */
  invoiceMonth: string
  paymentTermsDays: number | null
  /** YYYY-MM or null without terms. */
  estimatedPaymentMonth: string | null
  invoiceNumber: string | null
  paymentComplement: string | null
  isPaid: boolean
  /** auto: payments cover the total. manual: the user marked it. Null when not paid. */
  paidSource: PaidSource | null
  overdue: boolean
  createdAt: string
  version: string
}

export type PaidSource = 'auto' | 'manual'

export interface ReceivableDetail extends Receivable {
  payments: ReceivablePayment[]
}

export type CurrencyAmounts = Record<Currency, string>

export interface ReceivableList {
  items: Receivable[]
  totals: { total: CurrencyAmounts; owed: CurrencyAmounts }
}

export interface SaveReceivablePayload {
  invoiceNumber: string | null
  paymentComplement: string | null
  /** Only when the user changed the checkbox. */
  isPaid?: boolean
  payments: { id?: string; paidAt: string; amount: string }[]
  version: string
}

export interface CreateManualReceivablePayload {
  clientId: string
  reference: string
  currency: Currency
  total: string
  invoiceMonth: string
  paymentTermsDays?: number | null
  invoiceNumber?: string | null
  paymentComplement?: string | null
}

export interface LinkManualReceivablePayload {
  orderId: string
  version?: string
}

export const RECEIVABLE_FILTERS = ['all', 'pending', 'paid', 'overdue'] as const
export type ReceivableFilter = (typeof RECEIVABLE_FILTERS)[number]

export function isReceivableFilter(value: string | null): value is ReceivableFilter {
  return value === 'all' || value === 'pending' || value === 'paid' || value === 'overdue'
}

export const CURRENCIES: readonly Currency[] = ['MXN', 'USD']

export function clientName(client: ReceivableClient): string {
  return client.tradeName?.trim() || client.legalName
}

/** Oldest first, then by order number. */
export function sortReceivables(items: readonly Receivable[]): Receivable[] {
  return items
    .slice()
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt) || left.orderNumber.localeCompare(right.orderNumber))
}

export function filterReceivables(items: readonly Receivable[], filter: ReceivableFilter, query: string): Receivable[] {
  const q = query.trim().toLowerCase()
  return items.filter((item) => {
    if (q && !item.orderNumber.toLowerCase().includes(q)) return false
    if (filter === 'pending') return !item.isPaid
    if (filter === 'paid') return item.isPaid
    if (filter === 'overdue') return item.overdue
    return true
  })
}

/** Unpaid purchase orders of the same client and currency that can absorb a manual debt. */
export function linkableOrdersFor(items: readonly Receivable[], manual: Receivable): Receivable[] {
  return items.filter(
    (item) =>
      item.kind === 'order' &&
      !item.isPaid &&
      item.client.id === manual.client.id &&
      item.currency === manual.currency,
  )
}

export interface ReceivableGroup {
  client: ReceivableClient
  items: Receivable[]
  /** Balance per currency present in the group. Currencies are never summed together. */
  owed: { currency: Currency; amount: string }[]
}

export function groupByClient(items: readonly Receivable[]): ReceivableGroup[] {
  const groups = new Map<string, ReceivableGroup>()
  for (const item of items) {
    const group = groups.get(item.client.id) ?? { client: item.client, items: [], owed: [] }
    group.items.push(item)
    groups.set(item.client.id, group)
  }
  return [...groups.values()].map((group) => ({
    ...group,
    owed: CURRENCIES.filter((currency) => group.items.some((item) => item.currency === currency)).map((currency) => ({
      currency,
      amount: sumMoney(group.items.filter((item) => item.currency === currency).map((item) => item.balance)),
    })),
  }))
}

const CENT = 10n ** 10n

function cents(value: string): bigint | null {
  const exact = parseExact(value)
  return exact == null ? null : exact / CENT
}

export function sumMoney(values: readonly string[]): string {
  let total = 0n
  for (const value of values) total += cents(value) ?? 0n
  return formatScaled(total, 2)
}

export function subtractMoney(left: string, right: string): string {
  return formatScaled((cents(left) ?? 0n) - (cents(right) ?? 0n), 2)
}

export function isPaymentAmount(value: string): boolean {
  const trimmed = value.trim()
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return false
  const exact = parseExact(trimmed)
  return exact !== null && exact > 0n
}

export function exceedsTotal(total: string, amounts: readonly string[]): boolean {
  const limit = cents(total)
  if (limit === null) return false
  let sum = 0n
  for (const amount of amounts) sum += cents(amount) ?? 0n
  return sum > limit
}

export function monthIndex(month: string): number {
  return Number(month.slice(0, 4)) * 12 + (Number(month.slice(5, 7)) - 1)
}

export function currentYearMonth(now: Date = new Date()): string {
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}

/** Localized YYYY-MM selector options centered around today (18 months back, 6 forward). */
export function monthOptions(months: readonly string[], now: Date = new Date()): { value: string; label: string }[] {
  const base = now.getFullYear() * 12 + now.getMonth()
  const out: { value: string; label: string }[] = []
  for (let offset = -18; offset <= 6; offset += 1) {
    const idx = base + offset
    const year = Math.floor(idx / 12)
    const monthNum = ((idx % 12) + 12) % 12
    const value = `${year}-${String(monthNum + 1).padStart(2, '0')}`
    const name = months[monthNum] ?? String(monthNum + 1)
    out.push({ value, label: `${name} ${year}` })
  }
  return out
}
