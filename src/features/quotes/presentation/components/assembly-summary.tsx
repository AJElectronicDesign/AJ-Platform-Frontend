import type { Currency } from '@/features/clients/domain/client'
import type { AssemblyCalculation } from '@/features/quotes/domain/assembly'
import { formatMoney } from '@/features/quotes/presentation/format'
import type { AssemblyPreviewStatus } from '@/features/quotes/presentation/use-assembly-preview'
import { useI18n } from '@/shared/i18n'
import { AppTextStyles } from '@/shared/theme'
import { cn } from '@/shared/utils/cn'

export function AssemblySummary({
  currency,
  preview,
  status,
  error,
  addVat,
}: {
  currency: Currency | ''
  preview: AssemblyCalculation | null
  status: AssemblyPreviewStatus
  error: string | null
  addVat: boolean
}) {
  const { t } = useI18n()
  const copy = t.quotes.assembly
  const money = currency || preview?.currency || 'MXN'
  const empty = t.quotes.detail.none
  const document = preview?.preview
  const total = document?.total ?? preview?.total ?? null
  const showBreakdown = document ? document.showVatBreakdown : !addVat

  return (
    <aside className="rounded-3xl border border-border bg-white p-5 shadow-sm">
      <h2 className={AppTextStyles.h3}>{copy.previewTitle}</h2>
      <p className={cn(AppTextStyles.caption, 'mt-2')}>{copy.summaryHint}</p>
      {status === 'loading' ? <p className={cn(AppTextStyles.caption, 'mt-3')}>{copy.previewLoading}</p> : null}
      {status === 'incomplete' ? <p className={cn(AppTextStyles.caption, 'mt-3')}>{copy.previewIncomplete}</p> : null}
      {error ? <p className="mt-3 text-sm text-red-600" role="alert">{error}</p> : null}
      <div className="mt-4 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
      {document && document.rows.length > 0 ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {document.rows.map((row) => (
            <li key={`${row.kind}-${row.position}`} className="border-b border-border pb-2">
              <p className="whitespace-pre-line text-sm text-ink">{row.description}</p>
              <p className={cn(AppTextStyles.caption, 'mt-1 tabular-nums')}>{formatMoney(row.lineTotal, money, empty)}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className={AppTextStyles.bodySm}>{copy.previewEmpty}</p>
      )}
      <dl className="space-y-2">
        {showBreakdown ? (
          <>
            <Row label={t.quotes.detail.subtotal} value={formatMoney(document?.subtotal ?? preview?.subtotal, money, empty)} />
            <Row label={t.quotes.detail.vat} value={formatMoney(document?.vatAmount ?? preview?.vatAmount, money, empty)} />
          </>
        ) : null}
        <div className="flex items-baseline justify-between gap-3 border-t border-border pt-3">
          <dt className={AppTextStyles.bodyMd}>{copy.grandTotal.replace('{currency}', money)}</dt>
          <dd className="text-lg font-bold tabular-nums text-ink">{formatMoney(total, money, empty)}</dd>
        </div>
      </dl>
      </div>
    </aside>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className={AppTextStyles.bodySm}>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  )
}
