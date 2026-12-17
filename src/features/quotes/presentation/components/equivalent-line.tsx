import { cn } from '@/shared/utils/cn'

/** Small "TC 17.95" under combined amounts. Renders nothing without a rate. */
export function RateNote({ rate, label, className }: { rate: string | null; label: string; className?: string }) {
  if (!rate) return null
  return <p className={cn('mt-2 text-xs tabular-nums text-ink-muted', className)}>{label.replace('{rate}', rate)}</p>
}
