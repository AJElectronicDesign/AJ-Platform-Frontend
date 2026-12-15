import type { Currency } from '@/features/clients/domain/client'
import { equivalentMxn } from '@/features/quotes/domain/equivalent'
import { formatMoney } from '@/features/quotes/presentation/format'
import { cn } from '@/shared/utils/cn'

/** "Equivalente: 51,288.36 MXN · TC 17.95". Renders nothing without a rate. */
export function EquivalentLine({
  amounts,
  rate,
  label,
  rateLabel,
  className,
}: {
  amounts: Record<Currency, string>
  rate: string | null
  label: string
  rateLabel: string
  className?: string
}) {
  if (!rate) return null
  const value = equivalentMxn(amounts, rate)
  if (value == null) return null
  return (
    <p className={cn('mt-2 text-xs text-ink-muted', className)}>
      {label}: <span className="font-medium tabular-nums text-ink">{formatMoney(value, 'MXN')}</span>
      <span className="whitespace-nowrap tabular-nums"> · {rateLabel.replace('{rate}', rate)}</span>
    </p>
  )
}
