import { useEffect, useRef, useState, type FormEvent } from 'react'
import { TextField } from '@/features/clients/presentation/components/form-field'
import { StatusBanner } from '@/features/clients/presentation/components/status-banner'
import { formatMoney } from '@/features/quotes/presentation/format'
import {
  clientName,
  exceedsTotal,
  isPaymentAmount,
  subtractMoney,
  sumMoney,
  type Receivable,
  type ReceivableDetail,
  type ReceivableKind,
} from '@/features/receivables/domain/receivable'
import type { ReceivableRepository } from '@/features/receivables/domain/receivable-repository'
import { MonthText } from '@/features/receivables/presentation/components/month-text'
import { useI18n } from '@/shared/i18n'
import { ApiError } from '@/shared/infrastructure/http/api-error'
import { AppTextStyles } from '@/shared/theme'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Select } from '@/shared/ui/select'
import { cn } from '@/shared/utils/cn'

interface DraftPayment {
  key: string
  id?: string
  paidAt: string
  amount: string
}

interface PaymentErrors {
  paidAt?: string
  amount?: string
}

const checkboxClass = 'size-4 accent-brand-700'
let draftKey = 0
function nextKey(): string {
  draftKey += 1
  return 'payment-' + draftKey
}

function today(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return now.getFullYear() + '-' + month + '-' + day
}

function formatDateShort(isoDate: string): string {
  const [y, m, d] = isoDate.split('-')
  return y && m && d ? `${d}/${m}/${y}` : isoDate
}

export function ReceivablePanel({
  orderId,
  kind = 'order',
  repository,
  linkableOrders = [],
  onClose,
  onSaved,
  onLinked,
}: {
  orderId: string
  kind?: ReceivableKind
  repository: ReceivableRepository
  linkableOrders?: readonly Receivable[]
  onClose: () => void
  onSaved: (detail: ReceivableDetail) => void
  onLinked?: (targetOrderNumber: string) => void
}) {
  const { t } = useI18n()
  const copy = t.receivables
  const panel = copy.panel
  const linkCopy = panel.link
  const [detail, setDetail] = useState<ReceivableDetail | null>(null)
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [paymentComplement, setPaymentComplement] = useState('')
  const [manualPaid, setManualPaid] = useState<boolean | null>(null)
  const [payments, setPayments] = useState<DraftPayment[]>([])
  const [errors, setErrors] = useState<Record<string, PaymentErrors>>({})
  const [banner, setBanner] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [selectedOrderId, setSelectedOrderId] = useState(() => linkableOrders[0]?.orderId ?? '')
  const [linking, setLinking] = useState(false)
  const [linkError, setLinkError] = useState<string | null>(null)
  const closeRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const loader =
      kind === 'manual'
        ? repository.getManual(orderId, { signal: controller.signal })
        : repository.get(orderId, { signal: controller.signal })
    loader
      .then((next) => {
        setDetail(next)
        setInvoiceNumber(next.invoiceNumber ?? '')
        setPaymentComplement(next.paymentComplement ?? '')
        setManualPaid(null)
        setPayments(next.payments.map((payment) => ({ key: nextKey(), id: payment.id, paidAt: payment.paidAt, amount: payment.amount })))
        setLoadState('ready')
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadState('error')
      })
    return () => controller.abort()
  }, [orderId, kind, repository])

  useEffect(() => {
    if (linkableOrders.length === 0) {
      setSelectedOrderId('')
      return
    }
    if (!linkableOrders.some((order) => order.orderId === selectedOrderId)) {
      setSelectedOrderId(linkableOrders[0]?.orderId ?? '')
    }
  }, [linkableOrders, selectedOrderId])

  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    closeRef.current?.focus()
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onCloseRef.current()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const validAmounts = payments.filter((payment) => isPaymentAmount(payment.amount)).map((payment) => payment.amount.trim())
  const paid = sumMoney(validAmounts)
  const remaining = detail ? maxZero(subtractMoney(detail.total, paid)) : '0.00'
  const covered = detail !== null && !isZeroMoney(detail.total) && isZeroMoney(remaining)
  const isPaid = covered || (manualPaid ?? (detail !== null && detail.isPaid && detail.paidSource !== 'auto'))
  const balance = isPaid ? '0.00' : remaining

  const selectedOrder = linkableOrders.find((order) => order.orderId === selectedOrderId) ?? null
  const transferPayments = detail?.payments ?? []
  const transferPaid = sumMoney(transferPayments.map((payment) => payment.amount))
  const combinedPaid = selectedOrder ? sumMoney([selectedOrder.paidAmount, transferPaid]) : '0.00'
  const linkExceeds = selectedOrder !== null && exceedsTotal(selectedOrder.total, [selectedOrder.paidAmount, transferPaid])
  const linkedBalance = selectedOrder ? maxZero(subtractMoney(selectedOrder.total, combinedPaid)) : '0.00'

  function patchPayment(key: string, patch: Partial<DraftPayment>) {
    setPayments((current) => current.map((payment) => (payment.key === key ? { ...payment, ...patch } : payment)))
    setErrors((current) => {
      if (!current[key]) return current
      const next = { ...current }
      delete next[key]
      return next
    })
  }

  function validate(): Record<string, PaymentErrors> {
    const found: Record<string, PaymentErrors> = {}
    for (const payment of payments) {
      const entry: PaymentErrors = {}
      if (!payment.paidAt) entry.paidAt = panel.errors.date
      if (!isPaymentAmount(payment.amount)) entry.amount = panel.errors.amount
      if (entry.paidAt || entry.amount) found[payment.key] = entry
    }
    if (detail && Object.keys(found).length === 0 && exceedsTotal(detail.total, payments.map((payment) => payment.amount.trim()))) {
      const last = payments[payments.length - 1]
      if (last) found[last.key] = { amount: panel.errors.exceeds }
    }
    return found
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!detail || saving || linking) return
    setBanner(null)
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length > 0) return
    setSaving(true)
    try {
      const payload = {
        invoiceNumber: invoiceNumber.trim() || null,
        paymentComplement: paymentComplement.trim() || null,
        ...(manualPaid !== null ? { isPaid: manualPaid } : {}),
        payments: payments.map((payment) => ({
          ...(payment.id ? { id: payment.id } : {}),
          paidAt: payment.paidAt,
          amount: payment.amount.trim(),
        })),
        version: detail.version,
      }
      const saved =
        kind === 'manual' ? await repository.saveManual(orderId, payload) : await repository.save(orderId, payload)
      onSaved(saved)
    } catch (error) {
      setSaving(false)
      if (error instanceof ApiError) {
        if (error.code === 'RECEIVABLE_VERSION_CONFLICT') {
          setBanner(panel.errors.versionConflict)
          return
        }
        const rowErrors: Record<string, PaymentErrors> = {}
        for (const item of error.details) {
          const match = /^payments\.(\d+)\.(amount|paidAt)$/.exec(item.path)
          const payment = match ? payments[Number(match[1])] : undefined
          if (!match || !payment) continue
          const message = item.code === 'PAYMENT_EXCEEDS_BALANCE' ? panel.errors.exceeds : match[2] === 'paidAt' ? panel.errors.date : panel.errors.amount
          rowErrors[payment.key] = { ...rowErrors[payment.key], [match[2]]: message }
        }
        if (Object.keys(rowErrors).length > 0) {
          setErrors(rowErrors)
          return
        }
      }
      setBanner(panel.errors.generic)
    }
  }

  async function handleLink() {
    if (!detail || !selectedOrder || linking || saving || linkExceeds) return
    setLinkError(null)
    setLinking(true)
    try {
      await repository.linkManual(detail.orderId, {
        orderId: selectedOrder.orderId,
        version: detail.version,
      })
      onLinked?.(selectedOrder.orderNumber)
    } catch (error) {
      setLinking(false)
      if (error instanceof ApiError && error.code === 'PAYMENT_EXCEEDS_BALANCE') {
        setLinkError(linkCopy.exceedsError)
        return
      }
      if (error instanceof ApiError && error.code === 'RECEIVABLE_VERSION_CONFLICT') {
        setLinkError(panel.errors.versionConflict)
        return
      }
      setLinkError(linkCopy.genericError)
    }
  }

  const titleId = 'receivable-panel-title'
  const headerLabel = kind === 'manual' ? panel.manualTitle : panel.orderNumber

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-end bg-navy/40"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex h-full w-full max-w-[32rem] flex-col border-l border-border bg-white shadow-[var(--shadow-lift)]"
      >
        <form className="flex h-full flex-col" onSubmit={submit} noValidate>
          <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
            <div>
              <p className={cn(AppTextStyles.eyebrow, 'normal-case tracking-normal')}>
                {headerLabel}:{' '}
                <span className={kind === 'manual' ? 'font-sans font-semibold' : 'font-mono'}>
                  {detail?.orderNumber ?? ''}
                </span>
              </p>
              <h2 id={titleId} className={cn(AppTextStyles.h3, 'mt-2 text-xl')}>
                {detail ? clientName(detail.client) : headerLabel}
              </h2>
            </div>
            <button
              ref={closeRef}
              type="button"
              aria-label={panel.close}
              onClick={onClose}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border text-ink-muted hover:bg-brand-50 hover:text-brand-800"
            >
              <span aria-hidden="true" className="text-lg leading-none">
                ×
              </span>
            </button>
          </div>

          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
            {loadState === 'loading' ? <p className={AppTextStyles.bodySm}>{copy.loading}</p> : null}
            {loadState === 'error' ? <StatusBanner>{copy.loadError}</StatusBanner> : null}
            {banner ? <StatusBanner>{banner}</StatusBanner> : null}
            {detail ? (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField
                    id="receivable-invoice"
                    label={panel.invoice}
                    value={invoiceNumber}
                    maxLength={80}
                    autoComplete="off"
                    onChange={(event) => setInvoiceNumber(event.target.value)}
                  />
                  <TextField
                    id="receivable-complement"
                    label={panel.complement}
                    value={paymentComplement}
                    maxLength={80}
                    autoComplete="off"
                    onChange={(event) => setPaymentComplement(event.target.value)}
                  />
                </div>
                <label className="flex items-center gap-2 text-sm font-medium text-ink">
                  <input type="checkbox" className={checkboxClass} checked={isPaid} onChange={(event) => setManualPaid(event.target.checked)} />
                  {panel.isPaid}
                </label>
                <dl className="grid gap-4 rounded-2xl border border-border bg-surface-muted p-4 sm:grid-cols-3">
                  <div>
                    <dt className={AppTextStyles.caption}>{panel.invoiceMonth}</dt>
                    <dd className={cn(AppTextStyles.bodyMd, 'mt-1')}>
                      <MonthText month={detail.invoiceMonth} months={copy.months} />
                    </dd>
                  </div>
                  <div>
                    <dt className={AppTextStyles.caption}>{panel.terms}</dt>
                    <dd className={cn(AppTextStyles.bodyMd, 'mt-1')}>
                      {detail.paymentTermsDays == null ? '—' : panel.termsDays.replace('{count}', String(detail.paymentTermsDays))}
                    </dd>
                  </div>
                  <div>
                    <dt className={AppTextStyles.caption}>{panel.estimate}</dt>
                    <dd className={cn(AppTextStyles.bodyMd, 'mt-1')}>
                      {detail.estimatedPaymentMonth ? <MonthText month={detail.estimatedPaymentMonth} months={copy.months} /> : '—'}
                    </dd>
                  </div>
                </dl>

                <section>
                  <div className="flex items-center justify-between gap-3">
                    <h3 className={AppTextStyles.h3}>{panel.payments}</h3>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setPayments((current) => [...current, { key: nextKey(), paidAt: today(), amount: '' }])}
                    >
                      {panel.addPayment}
                    </Button>
                  </div>
                  {payments.length === 0 ? (
                    <p className={cn(AppTextStyles.bodySm, 'mt-3')}>{panel.noPayments}</p>
                  ) : (
                    <table className="mt-3 w-full border-separate border-spacing-0 text-left text-sm">
                      <thead className="text-ink-muted">
                        <tr>
                          <th scope="col" className="rounded-tl-2xl border-y border-l border-border bg-surface-muted px-4 py-2.5 font-medium">
                            {panel.date}
                          </th>
                          <th scope="col" className="rounded-tr-2xl border-y border-r border-border bg-surface-muted px-4 py-2.5 text-right font-medium">
                            {panel.amount}
                          </th>
                          <th scope="col" className="w-12 pl-3">
                            <span className="sr-only">{panel.removePayment}</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {payments.map((payment, index) => {
                          const rowError = errors[payment.key]
                          const last = index === payments.length - 1
                          return (
                            <tr key={payment.key}>
                              <td className={cn('border-b border-l border-border px-3 py-2 align-top', last && 'rounded-bl-2xl')}>
                                <Input
                                  type="date"
                                  aria-label={panel.date}
                                  value={payment.paidAt}
                                  aria-invalid={rowError?.paidAt ? true : undefined}
                                  onChange={(event) => patchPayment(payment.key, { paidAt: event.target.value })}
                                />
                                {rowError?.paidAt ? <p className="mt-1 text-xs font-medium text-red-700">{rowError.paidAt}</p> : null}
                              </td>
                              <td className={cn('border-b border-r border-border px-3 py-2 align-top', last && 'rounded-br-2xl')}>
                                <div className="flex items-center gap-2">
                                  <Input
                                    inputMode="decimal"
                                    aria-label={panel.amount}
                                    className="text-right tabular-nums"
                                    value={payment.amount}
                                    aria-invalid={rowError?.amount ? true : undefined}
                                    onChange={(event) => patchPayment(payment.key, { amount: event.target.value })}
                                  />
                                  <span className="text-xs text-ink-muted">{detail.currency}</span>
                                </div>
                                {rowError?.amount ? <p className="mt-1 text-right text-xs font-medium text-red-700">{rowError.amount}</p> : null}
                              </td>
                              <td className="pl-3 align-top pt-3">
                                <button
                                  type="button"
                                  aria-label={panel.removePayment}
                                  onClick={() => setPayments((current) => current.filter((item) => item.key !== payment.key))}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border text-ink-muted hover:bg-red-50 hover:text-red-700"
                                >
                                  <span aria-hidden="true">×</span>
                                </button>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  )}
                </section>

                <dl className="space-y-3 rounded-2xl border border-border p-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className={AppTextStyles.bodySm}>{panel.total}</dt>
                    <dd className={AppTextStyles.bodyMd}>{formatMoney(detail.total, detail.currency)}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className={AppTextStyles.bodySm}>{panel.paidAmount}</dt>
                    <dd className={AppTextStyles.bodyMd}>{formatMoney(paid, detail.currency)}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 border-t border-border pt-3">
                    <dt className={AppTextStyles.bodyMd}>{panel.balance}</dt>
                    <dd className="text-lg font-bold tracking-tight text-ink">{formatMoney(balance, detail.currency)}</dd>
                  </div>
                </dl>

                {kind === 'manual' ? (
                  <section className="rounded-2xl border border-border p-4">
                    <h3 className={AppTextStyles.h3}>{linkCopy.title}</h3>
                    {linkableOrders.length === 0 ? (
                      <p className={cn(AppTextStyles.bodySm, 'mt-3')}>{linkCopy.noOrders}</p>
                    ) : (
                      <>
                        <label className="mt-3 block space-y-2" htmlFor="receivable-link-order">
                          <span className={AppTextStyles.label}>{linkCopy.orderLabel}</span>
                          <Select
                            id="receivable-link-order"
                            value={selectedOrderId}
                            onChange={(event) => {
                              setSelectedOrderId(event.target.value)
                              setLinkError(null)
                            }}
                          >
                            {linkableOrders.map((order) => (
                              <option key={order.orderId} value={order.orderId}>
                                {order.orderNumber} · {formatMoney(order.total, order.currency)}
                              </option>
                            ))}
                          </Select>
                        </label>

                        {selectedOrder ? (
                          <div className="mt-4 rounded-2xl border border-border bg-surface-muted p-4">
                            <p className={cn(AppTextStyles.microLabel, 'text-ink-muted')}>
                              {linkCopy.previewTitle.replace('{order}', selectedOrder.orderNumber)}
                            </p>
                            <dl className="mt-3 space-y-2.5 text-sm">
                              <div className="flex items-baseline justify-between gap-3">
                                <dt className="text-ink-muted">{linkCopy.orderTotal}</dt>
                                <dd className="font-semibold text-ink tabular-nums">
                                  {formatMoney(selectedOrder.total, selectedOrder.currency)}
                                </dd>
                              </div>
                              <div className="flex items-baseline justify-between gap-3">
                                <dt className="text-ink-muted">{linkCopy.paymentsToTransfer}</dt>
                                <dd className="text-right font-medium text-ink tabular-nums">
                                  {transferPayments.length === 0
                                    ? linkCopy.noPaymentsToTransfer
                                    : transferPayments
                                        .map((p) => `${formatDateShort(p.paidAt)} · ${formatMoney(p.amount, detail.currency)}`)
                                        .join(', ')}
                                </dd>
                              </div>
                              <div className="flex items-baseline justify-between gap-3">
                                <dt className="text-ink-muted">{linkCopy.resultingPaid}</dt>
                                <dd className="font-medium text-ink tabular-nums">
                                  {formatMoney(selectedOrder.paidAmount, selectedOrder.currency)} →{' '}
                                  {formatMoney(combinedPaid, selectedOrder.currency)}
                                </dd>
                              </div>
                              {detail.invoiceNumber ? (
                                <div className="flex items-baseline justify-between gap-3">
                                  <dt className="text-ink-muted">
                                    {selectedOrder.invoiceNumber ? linkCopy.invoiceKept : linkCopy.invoiceTransfer}
                                  </dt>
                                  <dd className="font-mono text-xs text-ink">
                                    {selectedOrder.invoiceNumber
                                      ? linkCopy.invoiceKeptNote.replace('{invoice}', selectedOrder.invoiceNumber)
                                      : detail.invoiceNumber}
                                  </dd>
                                </div>
                              ) : null}
                              {detail.paymentComplement ? (
                                <div className="flex items-baseline justify-between gap-3">
                                  <dt className="text-ink-muted">
                                    {selectedOrder.paymentComplement ? linkCopy.complementKept : linkCopy.complementTransfer}
                                  </dt>
                                  <dd className="font-mono text-xs text-ink">
                                    {selectedOrder.paymentComplement
                                      ? linkCopy.complementKeptNote.replace('{complement}', selectedOrder.paymentComplement)
                                      : detail.paymentComplement}
                                  </dd>
                                </div>
                              ) : null}
                              <div className="flex items-baseline justify-between gap-3 border-t border-border pt-2.5">
                                <dt className="font-medium text-ink">{linkCopy.resultingBalance}</dt>
                                <dd className="text-lg font-bold tracking-tight text-ink tabular-nums">
                                  {formatMoney(linkedBalance, selectedOrder.currency)}
                                </dd>
                              </div>
                            </dl>
                          </div>
                        ) : null}

                        {linkExceeds ? (
                          <p role="alert" className="mt-3 text-xs font-medium text-red-700">
                            {linkCopy.exceedsError}
                          </p>
                        ) : null}
                        {linkError ? (
                          <p role="alert" className="mt-3 text-xs font-medium text-red-700">
                            {linkError}
                          </p>
                        ) : null}

                        <div className="mt-4 flex justify-end">
                          <Button
                            type="button"
                            disabled={!selectedOrder || linkExceeds || linking || saving}
                            onClick={handleLink}
                          >
                            {linking ? linkCopy.linking : linkCopy.confirm}
                          </Button>
                        </div>
                      </>
                    )}
                  </section>
                ) : null}
              </>
            ) : null}
          </div>

          <div className="flex justify-end gap-3 border-t border-border px-6 py-4">
            <Button type="button" variant="secondary" onClick={onClose}>
              {panel.cancel}
            </Button>
            <Button type="submit" disabled={!detail || saving || linking}>
              {saving ? panel.saving : panel.save}
            </Button>
          </div>
        </form>
      </aside>
    </div>
  )
}

function isZeroMoney(value: string): boolean {
  return /^-?0*(\.0*)?$/.test(value.trim())
}

function maxZero(value: string): string {
  return value.startsWith('-') ? '0.00' : value
}
