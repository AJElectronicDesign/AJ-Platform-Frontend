import type { AssemblyCalculation, CalcSection } from '@/features/quotes/domain/assembly'
import { mulExact, parseExact, roundExactToMoney } from '@/features/quotes/domain/money'
import type { PreviewKind, QuotePreview } from '@/features/quotes/domain/preview'
import { repricePreview } from '@/features/quotes/domain/preview-pricing'

export interface SectionFlags {
  includeComponents: boolean
  includePcb: boolean
}

export function sectionIncluded(section: CalcSection | PreviewKind | null, flags: SectionFlags): boolean {
  if (section === 'components') return flags.includeComponents
  if (section === 'pcb') return flags.includePcb
  return true
}

/** Drops components and PCB from the live calculation when those sections are off. Assembly stays. */
export function applyIncludedSections(
  calculation: AssemblyCalculation,
  flags: SectionFlags,
  vatRate = '0.1600',
): AssemblyCalculation {
  if (flags.includeComponents && flags.includePcb) return calculation
  const lines = calculation.lines.filter((line) => sectionIncluded(line.calcSection, flags))
  const preview = calculation.preview
    ? previewWithoutExcludedSections(calculation.preview, flags, vatRate)
    : null
  const droppedLines = lines.length !== calculation.lines.length
  const droppedRows = preview != null && calculation.preview != null && preview.rows.length !== calculation.preview.rows.length
  if (!droppedLines && !droppedRows) return calculation
  const totals = preview ?? totalsFromDisplayedLines(lines.map((line) => line.lineTotal), !calculation.assembly.addVat, vatRate)
  return {
    ...calculation,
    lines,
    preview,
    subtotal: totals?.subtotal ?? calculation.subtotal,
    vatAmount: totals?.vatAmount ?? calculation.vatAmount,
    total: totals?.total ?? calculation.total,
  }
}

/** Preview and PDF rows. Shipping and custom rows stay. Totals are rebuilt only when a row is removed. */
export function previewWithoutExcludedSections(
  preview: QuotePreview,
  flags: SectionFlags,
  vatRate = '0.1600',
): QuotePreview {
  if (flags.includeComponents && flags.includePcb) return preview
  const rows = preview.rows.filter((row) => sectionIncluded(row.kind, flags))
  if (rows.length === preview.rows.length) return preview
  return repricePreview({ ...preview, rows }, vatRate) ?? { ...preview, rows }
}

export function totalsFromDisplayedLines(
  lineTotals: readonly string[],
  includeVat: boolean,
  vatRate: string,
): { subtotal: string; vatAmount: string; total: string } | null {
  let subtotal = 0n
  for (const line of lineTotals) {
    const value = parseExact(line)
    if (value == null) return null
    subtotal += value
  }
  const rate = parseExact(vatRate)
  if (includeVat && rate == null) return null
  const vat = includeVat && rate != null ? mulExact(subtotal, rate) : 0n
  return {
    subtotal: roundExactToMoney(subtotal),
    vatAmount: roundExactToMoney(vat),
    total: roundExactToMoney(subtotal + vat),
  }
}
