import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { DeliveryOrderStatusBadge } from '@/features/delivery-orders/presentation/components/delivery-order-status-badge'
import {
  closingRatePercent,
  dashboardClientName,
  progressPercent,
  relativeTime,
  wholeQuantity,
  type CurrencyAmounts,
  type DashboardActivityKind,
  type DashboardSummary,
} from '@/features/dashboard/domain/dashboard'
import { HttpDashboardRepository, type DashboardRepository } from '@/features/dashboard/infrastructure/http-dashboard-repository'
import { combinedAmounts } from '@/features/quotes/domain/equivalent'
import { RateNote } from '@/features/quotes/presentation/components/equivalent-line'
import { formatMoney, formatQuoteDate } from '@/features/quotes/presentation/format'
import { useUsdMxnRate, type UsdMxnLoader } from '@/features/quotes/presentation/use-usd-mxn-rate'
import { StatusBanner } from '@/features/clients/presentation/components/status-banner'
import { Container } from '@/shared/components/container'
import { appDeliveryOrderPath, appQuotePath, appReceivablesFiltered, paths } from '@/shared/constants/paths'
import { useI18n } from '@/shared/i18n'
import type { DashboardCatalog } from '@/shared/i18n/types'
import { AppTextStyles } from '@/shared/theme'
import { Button } from '@/shared/ui/button'
import { cn } from '@/shared/utils/cn'

const sectionCard = 'overflow-hidden rounded-3xl border border-border bg-white shadow-sm'
const sectionHead = 'flex items-baseline justify-between gap-3 border-b border-border bg-surface-muted px-4 py-3.5'
const rowClass = 'cursor-pointer border-b border-border last:border-0 hover:bg-surface-muted focus-visible:bg-surface-muted focus-visible:outline-none'

const KPI_TONES = {
  drafts: 'text-ink',
  sent: 'text-brand-700',
  expiring: 'text-amber-700',
  openOrders: 'text-ink',
} as const

const ACTIVITY_DOTS: Record<DashboardActivityKind, string> = {
  quote_sent: 'bg-brand-300',
  quote_accepted: 'bg-emerald-500',
  quote_rejected: 'bg-red-400',
  order_created: 'bg-brand-500',
  certificate_issued: 'bg-brand-700',
}

function AmountColumn({ label, values }: { label: string; values: CurrencyAmounts }) {
  return (
    <div className="p-5">
      <p className={AppTextStyles.bodySm}>{label}</p>
      <dl className="mt-3 space-y-1">
        {CURRENCIES.map((currency) => (
          <div key={currency}>
            <dt className="sr-only">{label + ' ' + currency}</dt>
            <dd className="text-2xl font-bold tracking-tight tabular-nums text-ink">
              {formatMoney(values[currency], currency).replace(' ' + currency, '')}{' '}
              <span className="text-sm font-medium text-ink-muted">{currency}</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

const CURRENCIES = ['MXN', 'USD'] as const

/** Combined in both currencies with a rate; otherwise only currencies with an overdue balance. */
function overdueAmounts(values: CurrencyAmounts, rate: string | null): string {
  const combined = combinedAmounts(values, rate)
  if (combined) return CURRENCIES.map((currency) => formatMoney(combined[currency], currency)).join(' · ')
  const shown = CURRENCIES.filter((currency) => Number(values[currency]) > 0)
  return (shown.length > 0 ? shown : CURRENCIES).map((currency) => formatMoney(values[currency], currency)).join(' · ')
}

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match))
}

function daysLabel(copy: DashboardCatalog, days: number): string {
  if (days <= 0) return copy.today
  if (days === 1) return copy.oneDay
  return fill(copy.days, { count: days })
}

function whenLabel(copy: DashboardCatalog, at: string, locale: string, now: Date): string {
  const relative = relativeTime(at, now)
  switch (relative.unit) {
    case 'now':
      return copy.time.now
    case 'minutes':
      return fill(copy.time.minutes, { count: relative.value })
    case 'hours':
      return fill(copy.time.hours, { count: relative.value })
    case 'yesterday':
      return copy.time.yesterday
    case 'days':
      return fill(copy.time.days, { count: relative.value })
    case 'date':
      return formatQuoteDate(at, locale)
  }
}

export function DashboardPage({
  repository: injected,
  rateLoader,
}: { repository?: DashboardRepository; rateLoader?: UsdMxnLoader } = {}) {
  const { t, locale } = useI18n()
  const copy = t.dashboard
  const usdMxnRate = useUsdMxnRate(rateLoader)
  const shown = (values: CurrencyAmounts) => combinedAmounts(values, usdMxnRate) ?? values
  const navigate = useNavigate()
  const [repository] = useState<DashboardRepository>(() => injected ?? new HttpDashboardRepository())
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    repository
      .summary({ signal: controller.signal })
      .then((next) => {
        setSummary(next)
        setState('ready')
      })
      .catch(() => {
        if (!controller.signal.aborted) setState('error')
      })
    return () => controller.abort()
  }, [repository, reloadKey])

  const retry = useCallback(() => {
    setState('loading')
    setReloadKey((key) => key + 1)
  }, [])

  const now = new Date()
  const rate = summary ? closingRatePercent(summary.closingRate) : null
  const closed = summary ? summary.closingRate.accepted + summary.closingRate.rejected + summary.closingRate.expired : 0

  return (
    <section className="min-h-[calc(100vh-4rem)] bg-surface lg:min-h-[calc(100vh-4.25rem)]">
      <Container className="py-8 sm:py-10">
        <div>
          <p className={AppTextStyles.eyebrow}>{copy.title}</p>
          <h1 className={cn(AppTextStyles.h2, 'mt-2')}>{copy.title}</h1>
        </div>

        {state === 'loading' && !summary ? <p className={cn(AppTextStyles.bodySm, 'mt-8')}>{copy.loading}</p> : null}
        {state === 'error' ? (
          <div className="mt-8">
            <StatusBanner
              action={
                <Button type="button" variant="secondary" size="sm" onClick={retry}>
                  {copy.retry}
                </Button>
              }
            >
              {copy.loadError}
            </StatusBanner>
          </div>
        ) : null}

        {summary ? (
          <>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {(['drafts', 'sent', 'expiring', 'openOrders'] as const).map((key) => (
                <div key={key} className="rounded-3xl border border-border bg-white p-5 shadow-sm">
                  <p className={cn(AppTextStyles.microLabel, 'text-ink-muted')}>{copy.kpis[key].label}</p>
                  <p className={cn('mt-3 text-4xl font-bold tracking-tight tabular-nums', KPI_TONES[key])}>{summary.kpis[key]}</p>
                  <p className={cn(AppTextStyles.bodySm, 'mt-1')}>{copy.kpis[key].caption}</p>
                </div>
              ))}
            </div>

            <h2 className={cn(AppTextStyles.h3, 'mt-10')}>{copy.attention}</h2>

            {summary.overdueReceivables.count > 0 ? (
              <div
                role="status"
                className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3"
              >
                <p className="text-sm font-semibold text-red-800">
                  {summary.overdueReceivables.count === 1
                    ? copy.overdueOne
                    : fill(copy.overdueMany, { count: summary.overdueReceivables.count })}
                </p>
                <Link to={appReceivablesFiltered('overdue')} className="text-sm font-semibold text-red-800 underline underline-offset-4 hover:text-red-900">
                  {copy.overdueLink}
                </Link>
              </div>
            ) : null}

            <div className="mt-4 grid gap-6 lg:grid-cols-2">
              <section className={sectionCard}>
                <div className={sectionHead}>
                  <h3 className={AppTextStyles.h3}>{copy.expiringTitle}</h3>
                </div>
                {summary.expiringQuotes.length === 0 ? (
                  <p className={cn(AppTextStyles.bodySm, 'px-4 py-6')}>{copy.expiringEmpty}</p>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border text-ink-muted">
                      <tr>
                        <th scope="col" className="px-4 py-3 font-medium">{copy.client}</th>
                        <th scope="col" className="px-2 py-3 font-medium">{copy.folio}</th>
                        <th scope="col" className="px-2 py-3 text-right font-medium">{copy.amount}</th>
                        <th scope="col" className="whitespace-nowrap px-4 py-3 text-right font-medium">{copy.daysLeft}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.expiringQuotes.map((quote) => (
                        <tr
                          key={quote.id}
                          className={rowClass}
                          tabIndex={0}
                          onClick={() => navigate(appQuotePath(quote.id))}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') navigate(appQuotePath(quote.id))
                          }}
                        >
                          <td className="px-4 py-3 text-ink">{dashboardClientName(quote.client)}</td>
                          <td className="px-2 py-3 font-mono text-xs font-semibold tracking-wide text-ink">
                            <Link to={appQuotePath(quote.id)} onClick={(event) => event.stopPropagation()}>
                              {quote.folio}
                            </Link>
                          </td>
                          <td className="whitespace-nowrap px-2 py-3 text-right font-medium tabular-nums text-ink">
                            {formatMoney(quote.total, quote.currency).replace(' ' + quote.currency, '')}{' '}
                            <span className="text-xs font-normal text-ink-muted">{quote.currency}</span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span
                              className={cn(
                                'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
                                quote.daysLeft <= 2 ? 'bg-red-50 text-red-800' : 'bg-amber-50 text-amber-900',
                              )}
                            >
                              {daysLabel(copy, quote.daysLeft)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>

              <section className={sectionCard}>
                <div className={sectionHead}>
                  <h3 className={AppTextStyles.h3}>{copy.openOrdersTitle}</h3>
                </div>
                {summary.openOrders.length === 0 ? (
                  <p className={cn(AppTextStyles.bodySm, 'px-4 py-6')}>{copy.openOrdersEmpty}</p>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border text-ink-muted">
                      <tr>
                        <th scope="col" className="px-4 py-3 font-medium">{copy.client}</th>
                        <th scope="col" className="whitespace-nowrap px-2 py-3 font-medium">{copy.orderNumber}</th>
                        <th scope="col" className="px-2 py-3 font-medium">{copy.status}</th>
                        <th scope="col" className="px-4 py-3 font-medium">{copy.progress}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.openOrders.map((order) => {
                        const percent = progressPercent(order.delivered, order.ordered)
                        return (
                          <tr
                            key={order.id}
                            className={rowClass}
                            tabIndex={0}
                            onClick={() => navigate(appDeliveryOrderPath(order.id))}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter') navigate(appDeliveryOrderPath(order.id))
                            }}
                          >
                            <td className="px-4 py-3 text-ink">{dashboardClientName(order.client)}</td>
                            <td className="px-2 py-3 font-mono text-xs font-semibold tracking-wide text-ink">
                              <Link to={appDeliveryOrderPath(order.id)} onClick={(event) => event.stopPropagation()}>
                                {order.orderNumber}
                              </Link>
                            </td>
                            <td className="px-2 py-3">
                              <DeliveryOrderStatusBadge status={order.status} />
                            </td>
                            <td className="px-4 py-2">
                              <div className="w-24">
                                <p className="text-xs tabular-nums text-ink-muted">
                                  {wholeQuantity(order.delivered)} / {wholeQuantity(order.ordered)}
                                </p>
                                <div
                                  className="mt-1 h-2 overflow-hidden rounded-full bg-zinc-100"
                                  role="progressbar"
                                  aria-label={copy.progress}
                                  aria-valuenow={percent}
                                  aria-valuemin={0}
                                  aria-valuemax={100}
                                >
                                  <div className="h-full bg-brand-700" style={{ width: percent + '%' }} />
                                </div>
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                )}
              </section>
            </div>

            <div className="mt-6 grid gap-6 xl:grid-cols-3">
              <section className={cn(sectionCard, 'xl:col-span-2')}>
                <div className={sectionHead}>
                  <h3 className={AppTextStyles.h3}>{copy.amountsTitle}</h3>
                  <RateNote rate={usdMxnRate} label={copy.rate} className="mt-0" />
                </div>
                <div className="grid divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0">
                  <AmountColumn label={copy.sentQuotes} values={shown(summary.amounts.sentQuotes)} />
                  <AmountColumn label={copy.pendingDelivery} values={shown(summary.amounts.pendingDelivery)} />
                  <div className="flex flex-col">
                    <Link
                      to={paths.appReceivables}
                      className="block flex-1 transition-colors hover:bg-surface-muted focus-visible:bg-surface-muted focus-visible:outline-none"
                    >
                      <AmountColumn label={copy.receivable} values={shown(summary.amounts.receivable)} />
                    </Link>
                    {summary.overdueReceivables.count > 0 ? (
                      <Link
                        to={appReceivablesFiltered('overdue')}
                        className="block px-5 pb-5 text-sm font-semibold text-red-700 hover:text-red-900 hover:underline"
                      >
                        {fill(summary.overdueReceivables.count === 1 ? copy.overdueAmountsOne : copy.overdueAmountsMany, {
                          count: summary.overdueReceivables.count,
                          amounts: overdueAmounts(summary.overdueReceivables.amounts, usdMxnRate),
                        })}
                      </Link>
                    ) : null}
                  </div>
                </div>
              </section>

              <section className={sectionCard}>
                <div className={sectionHead}>
                  <h3 className={AppTextStyles.h3}>{copy.closingTitle}</h3>
                </div>
                <div className="flex flex-col justify-center p-5">
                  {rate == null ? (
                    <p className={AppTextStyles.bodySm}>{copy.closingEmpty}</p>
                  ) : (
                    <>
                      <p className="text-4xl font-bold tracking-tight tabular-nums text-brand-700">{rate}%</p>
                      <p className={cn(AppTextStyles.bodySm, 'mt-1')}>
                        {fill(copy.closingCaption, { accepted: summary.closingRate.accepted, closed })}
                      </p>
                      <div className="mt-4 h-2 overflow-hidden rounded-full bg-zinc-100">
                        <div className="h-full bg-brand-700" style={{ width: rate + '%' }} />
                      </div>
                    </>
                  )}
                </div>
              </section>
            </div>

            <section className={cn(sectionCard, 'mt-6')}>
              <div className={sectionHead}>
                <h3 className={AppTextStyles.h3}>{copy.activityTitle}</h3>
              </div>
              {summary.recentActivity.length === 0 ? (
                <p className={cn(AppTextStyles.bodySm, 'px-4 py-6')}>{copy.activityEmpty}</p>
              ) : (
                <ul className="divide-y divide-border">
                  {summary.recentActivity.map((item, index) => {
                    const target = item.quoteId ? appQuotePath(item.quoteId) : item.orderId ? appDeliveryOrderPath(item.orderId) : null
                    const body = (
                      <>
                        <span className={cn('h-2.5 w-2.5 shrink-0 rounded-full', ACTIVITY_DOTS[item.kind])} aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                          <p className={AppTextStyles.bodyMd}>{fill(copy.activity[item.kind], { reference: item.reference })}</p>
                          <p className={AppTextStyles.caption}>{dashboardClientName(item.client)}</p>
                        </div>
                        <span className="shrink-0 text-xs text-ink-muted">{whenLabel(copy, item.at, locale, now)}</span>
                      </>
                    )
                    return (
                      <li key={item.kind + item.reference + index}>
                        {target ? (
                          <Link to={target} className="flex items-center gap-4 px-4 py-3 hover:bg-surface-muted">
                            {body}
                          </Link>
                        ) : (
                          <div className="flex items-center gap-4 px-4 py-3">{body}</div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </>
        ) : null}
      </Container>
    </section>
  )
}
