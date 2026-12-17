import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { Currency } from '@/features/clients/domain/client'
import type { ClientRepository } from '@/features/clients/domain/client-repository'
import { StatusBanner } from '@/features/clients/presentation/components/status-banner'
import { combinedAmounts } from '@/features/quotes/domain/equivalent'
import { RateNote } from '@/features/quotes/presentation/components/equivalent-line'
import { formatMoney } from '@/features/quotes/presentation/format'
import { useUsdMxnRate, type UsdMxnLoader } from '@/features/quotes/presentation/use-usd-mxn-rate'
import { QuotesPage } from '@/features/quotes/presentation/quotes-page'
import {
  CURRENCIES,
  RECEIVABLE_FILTERS,
  clientName,
  filterReceivables,
  groupByClient,
  isReceivableFilter,
  linkableOrdersFor,
  sortReceivables,
  type Receivable,
  type ReceivableFilter,
  type ReceivableKind,
  type ReceivableList,
} from '@/features/receivables/domain/receivable'
import type { ReceivableRepository } from '@/features/receivables/domain/receivable-repository'
import { AddManualReceivableDialog } from '@/features/receivables/presentation/components/add-manual-receivable-dialog'
import { ReceivablePanel } from '@/features/receivables/presentation/components/receivable-panel'
import { MonthText } from '@/features/receivables/presentation/components/month-text'
import { useReceivableRepository } from '@/features/receivables/presentation/use-receivable-repository'
import { useI18n } from '@/shared/i18n'
import type { ReceivablesCatalog } from '@/shared/i18n/types'
import { AppTextStyles } from '@/shared/theme'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Select } from '@/shared/ui/select'
import { cn } from '@/shared/utils/cn'

const checkboxClass = 'size-4 accent-brand-700'
const th = 'px-2 py-3 font-medium leading-tight align-bottom'
const td = 'px-2 py-3'

function splitMoney(amount: string, currency: Currency): string {
  return formatMoney(amount, currency).replace(' ' + currency, '')
}

function TotalsCard({
  title,
  values,
  emphasis,
  footer,
}: {
  title: string
  values: Record<Currency, string>
  emphasis?: boolean
  footer?: ReactNode
}) {
  return (
    <div className="rounded-3xl border border-border bg-white p-5 shadow-sm">
      <p className={cn(AppTextStyles.microLabel, 'text-ink-muted')}>{title}</p>
      <dl className="mt-3 space-y-1.5">
        {CURRENCIES.map((currency) => (
          <div key={currency} className="flex items-baseline justify-between gap-3">
            <dt className="sr-only">{title + ' ' + currency}</dt>
            <dd className={cn('text-2xl font-bold tracking-tight tabular-nums', emphasis ? 'text-brand-700' : 'text-ink')}>
              {splitMoney(values[currency], currency)} <span className="text-sm font-medium text-ink-muted">{currency}</span>
            </dd>
          </div>
        ))}
      </dl>
      {footer}
    </div>
  )
}

function ReceivablesTable({
  items,
  grouped,
  copy,
  onOpen,
}: {
  items: readonly Receivable[]
  grouped: boolean
  copy: ReceivablesCatalog
  onOpen: (item: Receivable) => void
}) {
  const columns = copy.columns
  return (
    <table className="w-full text-left text-xs">
      <caption className="sr-only">{copy.title}</caption>
      <thead className="border-b border-border bg-surface-muted text-ink-muted">
        <tr>
          {grouped ? null : <th scope="col" className={th}>{columns.client}</th>}
          <th scope="col" className={th}>{columns.orderNumber}</th>
          <th scope="col" className={cn(th, 'text-right')}>{columns.cost}</th>
          <th scope="col" className={th}>{columns.invoiceMonth}</th>
          <th scope="col" className={th}>{columns.invoice}</th>
          <th scope="col" className={cn(th, 'text-right')}>{columns.paid}</th>
          <th scope="col" className={cn(th, 'text-right')}>{columns.balance}</th>
          <th scope="col" className={cn(th, 'text-center')}>{columns.isPaid}</th>
          <th scope="col" className={th}>{columns.complement}</th>
          <th scope="col" className={th}>{columns.estimate}</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => {
          const late = item.overdue
          const isManual = item.kind === 'manual'
          return (
            <tr
              key={`${item.kind}-${item.orderId}`}
              tabIndex={0}
              onClick={() => onOpen(item)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') onOpen(item)
              }}
              className={cn(
                'cursor-pointer border-b border-border last:border-0 focus-visible:outline-none',
                late ? 'bg-red-50 hover:bg-red-100/70 focus-visible:bg-red-100/70' : 'hover:bg-surface-muted focus-visible:bg-surface-muted',
              )}
            >
              {grouped ? null : <td className={cn(td, 'min-w-[9rem] text-ink')}>{clientName(item.client)}</td>}
              <th
                scope="row"
                className={cn(
                  td,
                  'text-xs font-semibold tracking-wide',
                  isManual ? 'font-sans' : 'whitespace-nowrap font-mono',
                  late ? 'text-red-800' : 'text-ink',
                )}
              >
                <span>{item.orderNumber}</span>
                {isManual ? (
                  <Badge className="ml-2 px-2 py-0.5 align-middle text-[0.65rem]">{copy.manualBadge}</Badge>
                ) : null}
              </th>
              <td className={cn(td, 'whitespace-nowrap text-right font-medium tabular-nums text-ink')}>
                {formatMoney(item.total, item.currency)}
              </td>
              <td className={cn(td, 'text-ink-muted')}>
                <MonthText month={item.invoiceMonth} months={copy.months} />
              </td>
              <td className={cn(td, 'whitespace-nowrap font-mono text-xs text-ink')}>{item.invoiceNumber ?? '—'}</td>
              <td className={cn(td, 'whitespace-nowrap text-right tabular-nums text-ink-muted')}>
                {formatMoney(item.paidAmount, item.currency)}
              </td>
              <td className={cn(td, 'whitespace-nowrap text-right font-medium tabular-nums', late ? 'text-red-800' : 'text-ink')}>
                {formatMoney(item.balance, item.currency)}
              </td>
              <td className={cn(td, 'text-center')}>
                <input
                  type="checkbox"
                  className={checkboxClass}
                  checked={item.isPaid}
                  readOnly
                  tabIndex={-1}
                  aria-label={columns.isPaid + ' ' + item.orderNumber}
                />
              </td>
              <td className={cn(td, 'whitespace-nowrap font-mono text-xs text-ink')}>{item.paymentComplement ?? '—'}</td>
              <td className={cn(td, late ? 'font-medium text-red-800' : 'text-ink-muted')}>
                {item.estimatedPaymentMonth ? <MonthText month={item.estimatedPaymentMonth} months={copy.months} /> : '—'}
                {late ? <Badge className="mt-1 bg-red-100 px-2 text-red-800">{copy.overdue}</Badge> : null}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

export function ReceivablesPage({
  repository: injected,
  clientRepository: injectedClients,
  rateLoader,
}: {
  repository?: ReceivableRepository
  clientRepository?: ClientRepository | null
  rateLoader?: UsdMxnLoader
} = {}) {
  const { t } = useI18n()
  const copy = t.receivables
  const rate = useUsdMxnRate(rateLoader)
  const defaultRepository = useReceivableRepository()
  const repository = injected ?? defaultRepository
  const [searchParams, setSearchParams] = useSearchParams()
  const statusParam = searchParams.get('estado')
  const filter: ReceivableFilter = isReceivableFilter(statusParam) ? statusParam : 'all'
  const grouped = searchParams.get('agrupar') === 'cliente'
  const [query, setQuery] = useState(searchParams.get('q') ?? '')
  const [list, setList] = useState<ReceivableList | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [reloadKey, setReloadKey] = useState(0)
  const [openItem, setOpenItem] = useState<{ id: string; kind: ReceivableKind } | null>(null)
  const [addOpen, setAddOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    repository
      .list({ signal: controller.signal })
      .then((next) => {
        setList(next)
        setState('ready')
      })
      .catch(() => {
        if (!controller.signal.aborted) setState('error')
      })
    return () => controller.abort()
  }, [repository, reloadKey])

  const reload = useCallback(() => {
    setState('loading')
    setReloadKey((key) => key + 1)
  }, [])

  const updateParam = useCallback(
    (key: string, value: string | null) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current)
          if (value) next.set(key, value)
          else next.delete(key)
          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  const visible = useMemo(
    () => (list ? filterReceivables(sortReceivables(list.items), filter, query) : []),
    [list, filter, query],
  )
  const groups = useMemo(() => (grouped ? groupByClient(visible) : []), [grouped, visible])

  const activeManualItem = useMemo(() => {
    if (!openItem || openItem.kind !== 'manual' || !list) return null
    return list.items.find((item) => item.kind === 'manual' && item.orderId === openItem.id) ?? null
  }, [openItem, list])

  const linkableOrders = useMemo(
    () => (activeManualItem && list ? linkableOrdersFor(list.items, activeManualItem) : []),
    [activeManualItem, list],
  )

  return (
    <QuotesPage wide>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className={AppTextStyles.eyebrow}>{copy.eyebrow}</p>
          <h1 className={cn(AppTextStyles.h2, 'mt-2')}>{copy.title}</h1>
        </div>
        <Button type="button" onClick={() => setAddOpen(true)}>
          {copy.addDebt}
        </Button>
      </div>

      {notice ? (
        <p role="status" className={cn(AppTextStyles.bodySm, 'mt-4 font-medium text-brand-800')}>
          {notice}
        </p>
      ) : null}

      {list ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:max-w-3xl">
          <TotalsCard
            title={copy.total}
            values={combinedAmounts(list.totals.total, rate) ?? list.totals.total}
            footer={<RateNote rate={rate} label={copy.rate} />}
          />
          <TotalsCard
            title={copy.owed}
            values={combinedAmounts(list.totals.owed, rate) ?? list.totals.owed}
            emphasis
            footer={<RateNote rate={rate} label={copy.rate} />}
          />
        </div>
      ) : null}

      <div className="mt-8 grid items-end gap-4 lg:grid-cols-[minmax(0,1.4fr)_auto_auto]">
        <label className="block space-y-2">
          <span className={AppTextStyles.label}>{copy.search}</span>
          <Input
            type="search"
            maxLength={100}
            placeholder={copy.searchPlaceholder}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              updateParam('q', event.target.value.trim() || null)
            }}
          />
        </label>
        <div className="space-y-2">
          <span className={cn(AppTextStyles.label, 'block')}>{copy.status}</span>
          <div role="group" aria-label={copy.status} className="inline-flex h-11 items-center rounded-xl border border-border bg-white p-1">
            {RECEIVABLE_FILTERS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={filter === id}
                onClick={() => updateParam('estado', id === 'all' ? null : id)}
                className={cn(
                  'h-full rounded-lg px-3.5 text-sm font-medium transition-colors',
                  filter === id ? 'bg-brand-50 font-semibold text-brand-800' : 'text-ink-muted hover:text-brand-800',
                )}
              >
                {copy.filters[id]}
              </button>
            ))}
          </div>
        </div>
        <label className="block space-y-2">
          <span className={cn(AppTextStyles.label, 'block')}>{copy.group}</span>
          <Select
            value={grouped ? 'client' : 'none'}
            onChange={(event) => updateParam('agrupar', event.target.value === 'client' ? 'cliente' : null)}
            className="lg:w-52"
          >
            <option value="none">{copy.groupNone}</option>
            <option value="client">{copy.groupClient}</option>
          </Select>
        </label>
      </div>

      {state === 'loading' && !list ? <p className={cn(AppTextStyles.bodySm, 'mt-6')}>{copy.loading}</p> : null}
      {state === 'error' ? (
        <div className="mt-6">
          <StatusBanner
            action={
              <Button type="button" variant="secondary" size="sm" onClick={reload}>
                {copy.retry}
              </Button>
            }
          >
            {copy.loadError}
          </StatusBanner>
        </div>
      ) : null}

      {list ? (
        <>
          <p className={cn(AppTextStyles.caption, 'mt-4')}>
            {visible.length === 1 ? copy.countOne : copy.countMany.replace('{count}', String(visible.length))}
          </p>
          {visible.length === 0 ? (
            <p className={cn(AppTextStyles.bodySm, 'mt-4 rounded-3xl border border-border bg-white px-4 py-6 shadow-sm')}>
              {list.items.length === 0 ? copy.empty : copy.emptyFiltered}
            </p>
          ) : grouped ? (
            <div className="mt-4 space-y-6">
              {groups.map((group) => (
                <section key={group.client.id} className="overflow-x-auto rounded-3xl border border-border bg-white shadow-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border bg-surface-muted px-4 py-3">
                    <h2 className={AppTextStyles.h3}>{clientName(group.client)}</h2>
                    <p className="text-sm text-ink-muted">
                      {copy.groupBalance}:{' '}
                      <span className="font-semibold text-ink">
                        {group.owed.map((entry) => formatMoney(entry.amount, entry.currency)).join(' · ')}
                      </span>
                    </p>
                  </div>
                  <ReceivablesTable
                    items={group.items}
                    grouped
                    copy={copy}
                    onOpen={(item) => setOpenItem({ id: item.orderId, kind: item.kind })}
                  />
                </section>
              ))}
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto rounded-3xl border border-border bg-white shadow-sm">
              <ReceivablesTable
                items={visible}
                grouped={false}
                copy={copy}
                onOpen={(item) => setOpenItem({ id: item.orderId, kind: item.kind })}
              />
            </div>
          )}
        </>
      ) : null}

      {openItem ? (
        <ReceivablePanel
          orderId={openItem.id}
          kind={openItem.kind}
          repository={repository}
          linkableOrders={linkableOrders}
          onClose={() => setOpenItem(null)}
          onSaved={() => {
            setOpenItem(null)
            setNotice(copy.panel.saved)
            reload()
          }}
          onLinked={(targetOrderNumber) => {
            setOpenItem(null)
            setNotice(copy.panel.link.linked.replace('{order}', targetOrderNumber))
            reload()
          }}
        />
      ) : null}

      {addOpen ? (
        <AddManualReceivableDialog
          open={addOpen}
          repository={repository}
          clientRepository={injectedClients}
          onClose={() => setAddOpen(false)}
          onCreated={() => {
            setAddOpen(false)
            setNotice(copy.createModal.created)
            reload()
          }}
        />
      ) : null}
    </QuotesPage>
  )
}
