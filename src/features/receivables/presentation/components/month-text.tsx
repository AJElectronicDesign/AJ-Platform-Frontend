import { monthIndex } from '@/features/receivables/domain/receivable'

/** "2026-12" → "Diciembre 2026", keeping the year on the same line. */
export function MonthText({ month, months }: { month: string; months: readonly string[] }) {
  const index = monthIndex(month)
  if (!Number.isFinite(index)) return <>{month}</>
  return (
    <>
      {months[index % 12]} <span className="inline-block">{Math.floor(index / 12)}</span>
    </>
  )
}
