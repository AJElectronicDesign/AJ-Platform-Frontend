import type { Currency } from '@/features/clients/domain/client'
import type { DeliveryOrderStatus } from '@/features/delivery-orders/domain/delivery-order'

export interface DashboardClient {
  id: string
  legalName: string
  tradeName: string | null
}

export const DASHBOARD_ACTIVITY_KINDS = [
  'quote_sent',
  'quote_accepted',
  'quote_rejected',
  'order_created',
  'certificate_issued',
] as const
export type DashboardActivityKind = (typeof DASHBOARD_ACTIVITY_KINDS)[number]

export type CurrencyAmounts = Record<Currency, string>

export interface DashboardSummary {
  kpis: { drafts: number; sent: number; expiring: number; openOrders: number }
  expiringQuotes: {
    id: string
    folio: string
    client: DashboardClient
    total: string
    currency: Currency
    validUntil: string
    daysLeft: number
  }[]
  openOrders: {
    id: string
    orderNumber: string
    client: DashboardClient
    status: DeliveryOrderStatus
    ordered: string
    delivered: string
  }[]
  amounts: { sentQuotes: CurrencyAmounts; pendingDelivery: CurrencyAmounts; receivable: CurrencyAmounts }
  closingRate: { month: string; accepted: number; rejected: number; expired: number }
  recentActivity: {
    kind: DashboardActivityKind
    reference: string
    client: DashboardClient
    at: string
    quoteId: string | null
    orderId: string | null
  }[]
  overdueReceivables: { count: number; amounts: CurrencyAmounts }
}

export function dashboardClientName(client: DashboardClient): string {
  return client.tradeName?.trim() || client.legalName
}

/** accepted / (accepted + rejected + expired). Null when nothing closed this month. */
export function closingRatePercent(rate: DashboardSummary['closingRate']): number | null {
  const closed = rate.accepted + rate.rejected + rate.expired
  if (closed === 0) return null
  return Math.round((rate.accepted / closed) * 100)
}

export function progressPercent(delivered: string, ordered: string): number {
  const total = Number(ordered)
  if (!Number.isFinite(total) || total <= 0) return 0
  const done = Number(delivered)
  return Math.max(0, Math.min(100, Math.round((done / total) * 100)))
}

/** "5.0000" → "5". */
export function wholeQuantity(value: string): string {
  const trimmed = value.trim()
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return trimmed
  return trimmed.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
}

export type RelativeTime =
  | { unit: 'now' }
  | { unit: 'minutes' | 'hours' | 'days'; value: number }
  | { unit: 'yesterday' }
  | { unit: 'date'; date: Date }

export function relativeTime(at: string, now: Date): RelativeTime {
  const then = new Date(at)
  const minutes = Math.floor((now.getTime() - then.getTime()) / 60_000)
  if (minutes < 1) return { unit: 'now' }
  if (minutes < 60) return { unit: 'minutes', value: minutes }
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return { unit: 'hours', value: hours }
  const days = Math.floor(hours / 24)
  if (days === 1) return { unit: 'yesterday' }
  if (days < 7) return { unit: 'days', value: days }
  return { unit: 'date', date: then }
}
