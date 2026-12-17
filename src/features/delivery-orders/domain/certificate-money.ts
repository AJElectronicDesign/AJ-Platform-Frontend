import { EXACT_SCALE, formatScaled, mulExact, parseExact, roundExactToMoney } from '@/features/quotes/domain/money'

export interface CertificateMoneyLine {
  quantity: string
  unitPrice: string
}

export interface CertificateMoney {
  /** One entry per input line. Null when that line is not a decimal yet. */
  lineTotals: (string | null)[]
  subtotal: string | null
  vatAmount: string | null
  total: string | null
}

/**
 * Certificate totals. Each line stays exact (quantity × price) until the end.
 * The displayed line amount is that product rounded to 2. Subtotal rounds the
 * sum of the exact products. VAT rounds (exact sum × rate). Total adds those
 * two already-rounded amounts.
 */
export function priceCertificate(
  lines: readonly CertificateMoneyLine[],
  includeVat: boolean,
  vatRate: string,
  vatIncluded = false,
): CertificateMoney {
  const exacts: Array<bigint | null> = lines.map((line) => {
    const quantity = parseExact(line.quantity)
    const price = parseExact(line.unitPrice)
    if (quantity == null || price == null) return null
    return mulExact(quantity, price)
  })
  const lineTotals = exacts.map((exact) => (exact == null ? null : roundExactToMoney(exact)))
  if (exacts.some((exact) => exact == null)) {
    return { lineTotals, subtotal: null, vatAmount: null, total: null }
  }

  const sum = exacts.reduce<bigint>((total, exact) => total + (exact ?? 0n), 0n)
  if (vatIncluded) {
    const split = splitIncludedVat(sum, vatRate)
    if (!split) return { lineTotals, subtotal: null, vatAmount: null, total: null }
    return { lineTotals, ...split }
  }

  const subtotal = roundExactToMoney(sum)
  const rate = parseExact(vatRate)
  const vatAmount = includeVat ? (rate == null ? null : roundExactToMoney(mulExact(sum, rate))) : '0.00'
  if (vatAmount == null) {
    return { lineTotals, subtotal, vatAmount: null, total: null }
  }

  const subtotalCents = parseExact(subtotal)
  const vatCents = parseExact(vatAmount)
  if (subtotalCents == null || vatCents == null) {
    return { lineTotals, subtotal, vatAmount, total: null }
  }

  return {
    lineTotals,
    subtotal,
    vatAmount,
    total: roundExactToMoney(subtotalCents + vatCents),
  }
}

export function sumQuantities(values: readonly string[]): string | null {
  if (values.length === 0) return null
  let total = 0n
  for (const value of values) {
    const exact = parseExact(value)
    if (exact == null) return null
    total += exact
  }
  const trimmed = formatScaled(total, EXACT_SCALE).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
  if (!trimmed.includes('.')) return `${trimmed}.00`
  const fraction = trimmed.split('.')[1] ?? ''
  return fraction.length >= 2 ? trimmed : `${trimmed}${'0'.repeat(2 - fraction.length)}`
}

/**
 * Prices that already carry VAT (quote with "Agregar IVA"). Total is the
 * exact sum rounded once. Subtotal is the exact sum / (1 + rate), rounded
 * once. VAT is total - subtotal, so VAT is never added twice.
 */
export function splitIncludedVat(
  exactSum: bigint,
  vatRate: string,
): { subtotal: string; vatAmount: string; total: string } | null {
  const rate = parseExact(vatRate)
  if (rate == null) return null
  const unit = 10n ** BigInt(EXACT_SCALE)
  const totalCents = parseExact(roundExactToMoney(exactSum))
  if (totalCents == null) return null
  const numerator = exactSum * unit
  const denominator = (unit + rate) * 10n ** BigInt(EXACT_SCALE - 2)
  const subtotalCents = (2n * numerator + denominator) / (2n * denominator)
  const totalInCents = totalCents / 10n ** BigInt(EXACT_SCALE - 2)
  return {
    subtotal: formatScaled(subtotalCents, 2),
    vatAmount: formatScaled(totalInCents - subtotalCents, 2),
    total: formatScaled(totalInCents, 2),
  }
}
