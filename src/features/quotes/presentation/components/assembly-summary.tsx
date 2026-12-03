import type { Currency } from '@/features/clients/domain/client'
import type { AssemblyCalculation } from '@/features/quotes/domain/assembly'
import { formatScaled, parseScaled, previewQuoteTotals } from '@/features/quotes/domain/money'
import type { QuoteLineForm } from '@/features/quotes/domain/quote'
import { formatMoney } from '@/features/quotes/presentation/format'
import type { AssemblyPreviewStatus } from '@/features/quotes/presentation/use-assembly-preview'
import { useI18n } from '@/shared/i18n'
import { AppTextStyles } from '@/shared/theme'
import { cn } from '@/shared/utils/cn'

function addMoney(left: string, right: string): string {
  return formatScaled(parseScaled(left, 2) + parseScaled(right, 2), 2)
}

export function AssemblySummary({
  currency,
  preview,
  status,
  error,
  showVatLegend,
  manualItems,
}: {
  currency: Currency | ''
  preview: AssemblyCalculation | null
  status: AssemblyPreviewStatus
  error: string | null
  showVatLegend: boolean
  manualItems: QuoteLineForm[]
}) {
  const { t } = useI18n()
  const copy = t.quotes.assembly
  const money = currency || 'MXN'
  const empty = t.quotes.detail.none
  const manual = previewQuoteTotals(manualItems, false, '0')
  const manualSubtotal = manualItems.length > 0 ? manual.subtotal : null
  const grand =
    preview && manualSubtotal ? addMoney(preview.total, manualSubtotal) : (preview?.total ?? null)

  return (
    <aside className="rounded-3xl border border-border bg-white p-5 shadow-sm sm:p-6 lg:sticky lg:top-6">
      <h2 className={AppTextStyles.h3}>{copy.summary}</h2>
      <p className={cn(AppTextStyles.caption, 'mt-2')}>{copy.summaryHint}</p>
      {status === 'loading' ? <p className={cn(AppTextStyles.caption, 'mt-3')}>{copy.previewLoading}</p> : null}
      {status === 'incomplete' ? <p className={cn(AppTextStyles.caption, 'mt-3')}>{copy.previewIncomplete}</p> : null}
      {error ? (
        <p className={cn(AppTextStyles.caption, 'mt-3 text-red-600')} role="alert">
          {error}
        </p>
      ) : null}
      <dl className="mt-4 space-y-3">
        <Row
          label={copy.sectionComponents}
          value={sectionAmount(preview, 'components', money, empty, copy.excluded)}
        />
        <Row label={copy.sectionPcb} value={sectionAmount(preview, 'pcb', money, empty, copy.excluded)} />
        <Row
          label={copy.sectionAssembly}
          value={preview ? formatMoney(preview.assembly.assemblyService.chargedCurrency, money, empty) : empty}
        />
        {manualSubtotal ? <Row label={copy.freeLines} value={formatMoney(manualSubtotal, money, empty)} /> : null}
        <div className="flex items-baseline justify-between gap-3 border-t border-border pt-3">
          <dt className={AppTextStyles.bodyMd}>{copy.grandTotal.replace('{currency}', money)}</dt>
          <dd className="text-lg font-bold tracking-tight text-ink tabular-nums">
            {formatMoney(grand, money, empty)}
          </dd>
        </div>
      </dl>
      {showVatLegend ? <p className={cn(AppTextStyles.bodySm, 'mt-4')}>{copy.vatLegend}</p> : null}
    </aside>
  )
}

function sectionAmount(
  preview: AssemblyCalculation | null,
  section: 'components' | 'pcb',
  currency: string,
  empty: string,
  excluded: string,
): string {
  if (!preview) {
    return empty
  }

  const block = preview.assembly[section]

  if (!block.included) {
    return excluded
  }

  return formatMoney(block.chargedCurrency, currency, empty)
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className={AppTextStyles.bodySm}>{label}</dt>
      <dd className={cn(AppTextStyles.bodyMd, 'tabular-nums')}>{value}</dd>
    </div>
  )
}
