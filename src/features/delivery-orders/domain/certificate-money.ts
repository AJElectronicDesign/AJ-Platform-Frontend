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
