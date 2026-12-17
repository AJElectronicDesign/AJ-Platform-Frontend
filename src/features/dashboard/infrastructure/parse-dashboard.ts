import type { Currency } from '@/features/clients/domain/client'
import { isDeliveryOrderStatus } from '@/features/delivery-orders/domain/delivery-order'
import {
  DASHBOARD_ACTIVITY_KINDS,
  type CurrencyAmounts,
  type DashboardActivityKind,
  type DashboardClient,
  type DashboardSummary,
} from '@/features/dashboard/domain/dashboard'

export class InvalidDashboardResponseError extends Error {
  readonly code = 'invalid_response' as const

  constructor() {
    super('The server returned an invalid dashboard response.')
    this.name = 'InvalidDashboardResponseError'
  }
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new InvalidDashboardResponseError()
  return value as Record<string, unknown>
}

function list(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new InvalidDashboardResponseError()
  return value
}

function text(source: Record<string, unknown>, key: string): string {
  const value = source[key]
  if (typeof value !== 'string') throw new InvalidDashboardResponseError()
  return value
}

function nullableText(source: Record<string, unknown>, key: string): string | null {
  const value = source[key]
  if (value === null || value === undefined) return null
  if (typeof value !== 'string') throw new InvalidDashboardResponseError()
  return value
}

function count(source: Record<string, unknown>, key: string): number {
  const value = source[key]
  if (typeof value !== 'number' || !Number.isInteger(value)) throw new InvalidDashboardResponseError()
  return value
}

function currency(value: unknown): Currency {
  if (value === 'MXN' || value === 'USD') return value
  throw new InvalidDashboardResponseError()
}

function amounts(value: unknown): CurrencyAmounts {
  const source = record(value)
  return { MXN: text(source, 'MXN'), USD: text(source, 'USD') }
}

function client(value: unknown): DashboardClient {
  const source = record(value)
  return { id: text(source, 'id'), legalName: text(source, 'legalName'), tradeName: nullableText(source, 'tradeName') }
}

function activityKind(value: unknown): DashboardActivityKind {
  const match = DASHBOARD_ACTIVITY_KINDS.find((kind) => kind === value)
  if (!match) throw new InvalidDashboardResponseError()
  return match
}

export function parseDashboardSummary(value: unknown): DashboardSummary {
  const source = record(record(value).summary)
  const kpis = record(source.kpis)
  const amountsSource = record(source.amounts)
  const overdueSource = record(source.overdueReceivables)
  const rate = record(source.closingRate)
  return {
    kpis: {
      drafts: count(kpis, 'drafts'),
      sent: count(kpis, 'sent'),
      expiring: count(kpis, 'expiring'),
      openOrders: count(kpis, 'openOrders'),
    },
    expiringQuotes: list(source.expiringQuotes).map((entry) => {
      const item = record(entry)
      return {
        id: text(item, 'id'),
        folio: text(item, 'folio'),
        client: client(item.client),
        total: text(item, 'total'),
        currency: currency(item.currency),
        validUntil: text(item, 'validUntil'),
        daysLeft: count(item, 'daysLeft'),
      }
    }),
    openOrders: list(source.openOrders).map((entry) => {
      const item = record(entry)
      const status = item.status
      if (typeof status !== 'string' || !isDeliveryOrderStatus(status)) throw new InvalidDashboardResponseError()
      return {
        id: text(item, 'id'),
        orderNumber: text(item, 'orderNumber'),
        client: client(item.client),
        status,
        ordered: text(item, 'ordered'),
        delivered: text(item, 'delivered'),
      }
    }),
    amounts: {
      sentQuotes: amounts(amountsSource.sentQuotes),
      pendingDelivery: amounts(amountsSource.pendingDelivery),
      receivable: amounts(amountsSource.receivable),
    },
    closingRate: {
      month: text(rate, 'month'),
      accepted: count(rate, 'accepted'),
      rejected: count(rate, 'rejected'),
      expired: count(rate, 'expired'),
    },
    recentActivity: list(source.recentActivity).map((entry) => {
      const item = record(entry)
      return {
        kind: activityKind(item.kind),
        reference: text(item, 'reference'),
        client: client(item.client),
        at: text(item, 'at'),
        quoteId: nullableText(item, 'quoteId'),
        orderId: nullableText(item, 'orderId'),
      }
    }),
    overdueReceivables: {
      count: count(overdueSource, 'count'),
      amounts: amounts(overdueSource.amounts),
    },
  }
}
