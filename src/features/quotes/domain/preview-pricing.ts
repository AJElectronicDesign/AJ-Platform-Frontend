import type { QuotePreview } from '@/features/quotes/domain/preview'
import {
  formatScaled,
  normalizeDecimal,
  parseQuantity,
  parseScaled,
  parseUnitPrice,
  priceQuote,
  roundHalfAwayFromZero,
} from '@/features/quotes/domain/money'

/**
 * Live totals for the editable preview sheet.
 *
 * Matches `pricePreview` in AJ-Platform-Backend (`quote-preview.ts`):
 * line total = round half away from zero of quantity × unit price to 2 decimals,
 * subtotal = sum of those line totals.
 * When `addVat` is true the IVA factor is already inside the unit prices, so
 * VAT stays 0.00. Otherwise VAT is round(subtotal × the quote VAT rate, 2)
 * and the total is subtotal + VAT.
 */
export function repricePreview(preview: QuotePreview, vatRate = '0.1600'): QuotePreview | null {
  const lines = []

  for (const row of preview.rows) {
    const quantity = parseQuantity(row.quantity)
    const unitPrice = parseUnitPrice(row.unitPrice)

    if (!quantity.ok || !unitPrice.ok) {
      return null
    }

    lines.push({
      description: row.description,
      quantity: quantity.value,
      unitPrice: unitPrice.value,
    })
  }

  const priced = priceQuote(lines, false, '0.0000')

  if (!priced.ok) {
    return null
  }

  const rate = normalizeDecimal(vatRate, 4)
  const subtotal = parseScaled(priced.priced.subtotal, 2)
  const vatCents = preview.addVat
    ? 0n
    : roundHalfAwayFromZero(subtotal * parseScaled(rate, 4), 6, 2)

  return {
    ...preview,
    showVatBreakdown: !preview.addVat,
    rows: preview.rows.map((row, index) => {
      const item = priced.priced.items[index]

      return {
        ...row,
        position: index + 1,
        quantity: item?.quantity ?? row.quantity,
        unitPrice: item?.unitPrice ?? row.unitPrice,
        lineTotal: item?.lineTotal ?? row.lineTotal,
      }
    }),
    subtotal: priced.priced.subtotal,
    vatAmount: formatScaled(vatCents, 2),
    total: formatScaled(subtotal + vatCents, 2),
  }
}
