import type { QuotePreview } from '@/features/quotes/domain/preview'
import { mulExact, parseExact, parseQuantity, parseUnitPrice, roundExactToMoney } from '@/features/quotes/domain/money'

/**
 * Live totals for the editable preview sheet.
 *
 * Quantity × unit price, the subtotal, VAT and the grand total stay exact.
 * Only the stored display strings are rounded to 2 decimals, half away from zero.
 * When `addVat` is true, VAT is already inside the prices, so the VAT amount is 0.
 */
/**
 * The sheet shows only Total when IVA is already inside the unit price.
 * The calculator flag wins when the saved document still lists Subtotal and VAT.
 */
export function alignPreviewVat(preview: QuotePreview, addVat: boolean | null | undefined): QuotePreview {
  if (addVat == null) return preview
  if (preview.addVat === addVat && preview.showVatBreakdown === !addVat) return preview
  if (!addVat) return { ...preview, addVat: false, showVatBreakdown: true }
  return {
    ...preview,
    addVat: true,
    showVatBreakdown: false,
    vatAmount: '0.00',
    total: preview.addVat ? preview.total : preview.subtotal,
  }
}

export function repricePreview(preview: QuotePreview, vatRate = '0.1600'): QuotePreview | null {
  const exactLines: bigint[] = []
  const quantities: string[] = []
  const prices: string[] = []

  for (const row of preview.rows) {
    const quantity = parseQuantity(row.quantity)
    const unitPrice = parseUnitPrice(row.unitPrice)
    if (!quantity.ok || !unitPrice.ok) return null
    const left = parseExact(quantity.value)
    const right = parseExact(unitPrice.value)
    if (left == null || right == null) return null
    quantities.push(quantity.value)
    prices.push(unitPrice.value)
    exactLines.push(mulExact(left, right))
  }

  const subtotal = exactLines.reduce((sum, line) => sum + line, 0n)
  const rate = parseExact(vatRate)
  if (!preview.addVat && rate == null) return null
  const vat = preview.addVat || rate == null ? 0n : mulExact(subtotal, rate)
  const total = subtotal + vat

  return {
    ...preview,
    showVatBreakdown: !preview.addVat,
    rows: preview.rows.map((row, index) => ({
      ...row,
      position: index + 1,
      quantity: quantities[index] ?? row.quantity,
      unitPrice: prices[index] ?? row.unitPrice,
      lineTotal: roundExactToMoney(exactLines[index] ?? 0n),
    })),
    subtotal: roundExactToMoney(subtotal),
    vatAmount: roundExactToMoney(vat),
    total: roundExactToMoney(total),
  }
}
