import { convertCaptured } from '@/features/quotes/domain/capture-currency'
import { mulExact, parseExact, roundExactToMoney } from '@/features/quotes/domain/money'

/** Captured prices in another currency are converted with the sell rate first. */
export interface CaptureConversion {
  quoteCurrency: string
  captureCurrency: string
  sellRate: string
}

function captured(raw: string, conversion?: CaptureConversion): bigint | null {
  const value = parseExact(raw)
  if (value == null || !conversion) return value
  return convertCaptured(value, conversion.quoteCurrency, conversion.captureCurrency, conversion.sellRate)
}

/** 1.16 when VAT is added inside the price. 1 when the document adds VAT later. */
export function serviceIvaFactor(addVat: boolean): '1.16' | '1' {
  return addVat ? '1.16' : '1'
}

/**
 * Final unit price = captured (in the quote currency) × IVA × ISR × AJ.
 * Amount = that unrounded price × quantity.
 * Only the returned strings are rounded to 2 decimals.
 */
export function serviceLineAmounts(input: {
  capturedUnitPrice: string
  quantity: string
  ivaFactor: string
  isrFactor: string
  ajFactor: string
  conversion?: CaptureConversion
}): { finalUnit: string | null; amount: string | null } {
  const unit = captured(input.capturedUnitPrice, input.conversion)
  const quantity = parseExact(input.quantity)
  const iva = parseExact(input.ivaFactor)
  const isr = parseExact(input.isrFactor)
  const aj = parseExact(input.ajFactor)
  if (unit == null || quantity == null || iva == null || isr == null || aj == null) {
    return { finalUnit: null, amount: null }
  }
  const finalUnit = mulExact(mulExact(mulExact(unit, iva), isr), aj)
  return {
    finalUnit: roundExactToMoney(finalUnit),
    amount: roundExactToMoney(mulExact(finalUnit, quantity)),
  }
}

/** Document totals. VAT is added only when the 1.16 factor is not already inside the price. */
export function serviceDocumentTotals(
  lines: readonly { capturedUnitPrice: string; quantity: string }[],
  addVat: boolean,
  isrFactor: string,
  ajFactor: string,
  conversion?: CaptureConversion,
): { subtotal: string; vatAmount: string; total: string } | null {
  const iva = parseExact(serviceIvaFactor(addVat))
  const isr = parseExact(isrFactor)
  const aj = parseExact(ajFactor)
  if (iva == null || isr == null || aj == null) return null
  let sum = 0n
  for (const line of lines) {
    const unit = captured(line.capturedUnitPrice, conversion)
    const quantity = parseExact(line.quantity)
    if (unit == null || quantity == null) return null
    const finalUnit = mulExact(mulExact(mulExact(unit, iva), isr), aj)
    const rounded = parseExact(roundExactToMoney(mulExact(finalUnit, quantity)))
    if (rounded == null) return null
    sum += rounded
  }
  const vat = addVat ? 0n : mulExact(sum, parseExact('0.16') ?? 0n)
  return {
    subtotal: roundExactToMoney(sum),
    vatAmount: roundExactToMoney(vat),
    total: roundExactToMoney(sum + vat),
  }
}
