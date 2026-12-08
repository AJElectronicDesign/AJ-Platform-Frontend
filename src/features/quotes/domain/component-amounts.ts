import { mulExact, parseExact, roundExactToMoney } from '@/features/quotes/domain/money'

/**
 * Local assembly amounts. Each step keeps the previous unrounded value.
 * Only the strings returned here are rounded to 2 decimals, half away from zero.
 *
 * Mouser IVA = cost × iva. ISR is not applied.
 * Mouser AJ  = IVA × ajComponents
 * Digikey tax = cost + dhl (a sum). AJ = that tax × ajDigikey.
 * IVA and ISR are not applied to Digikey. The EUA tax input is not part of this step.
 * Digikey tax and AJ are shown on the row and do not enter the total.
 * Total USD  = Mouser AJ only
 * Total currency = total USD × fx (fx is 1 when the quote is USD, otherwise the sell rate)
 * Per piece = total currency / quantity
 */
export interface ComponentAmounts {
  mouserIvaUsd: string | null
  mouserAjUsd: string | null
  digikeyTaxUsd: (string | null)[]
  digikeyAjUsd: (string | null)[]
  totalUsd: string | null
  totalCurrency: string | null
  perPiece: string | null
}

export function componentAmounts(input: {
  mouserUsd: string
  ivaFactor: string
  ajComponents: string
  ajDigikey: string
  dhlComponentsUsd: string
  digikey: readonly { digikeyUsd: string; taxesEuaUsd: string }[]
  sellRate: string
  quantity: string
  currency: string
}): ComponentAmounts {
  const iva = required(input.ivaFactor)
  const ajComponents = required(input.ajComponents)
  const ajDigikey = required(input.ajDigikey)
  const dhl = optional(input.dhlComponentsUsd)
  const mouser = required(input.mouserUsd)
  const mouserIva = mouser != null && iva != null ? mulExact(mouser, iva) : null
  const mouserAj = mouserIva != null && ajComponents != null ? mulExact(mouserIva, ajComponents) : null

  const digikey = input.digikey.map((row) => {
    if (!row.digikeyUsd.trim()) return null
    const cost = required(row.digikeyUsd)
    if (cost == null || ajDigikey == null || dhl == null) return null
    const tax = cost + dhl
    return { tax, aj: mulExact(tax, ajDigikey) }
  })

  const converted = convert(mouserAj, input.sellRate, input.quantity, input.currency)

  return {
    mouserIvaUsd: show(mouserIva),
    mouserAjUsd: show(mouserAj),
    digikeyTaxUsd: digikey.map((row) => show(row?.tax ?? null)),
    digikeyAjUsd: digikey.map((row) => show(row?.aj ?? null)),
    totalUsd: show(mouserAj),
    totalCurrency: show(converted.total),
    perPiece: show(converted.perPiece),
  }
}

export interface SectionAmounts {
  taxUsd: string | null
  extraUsd: string | null
  totalUsd: string | null
  ajUsd: string | null
  totalCurrency: string | null
  perPiece: string | null
}

/** PCB costs. `extraUsd` is release. Each multiply uses the unrounded previous step. */
export function pcbAmounts(input: {
  purchaseUsd: string
  shippingUsd: string
  ivaFactor: string
  isrPcb: string
  releaseFactor: string
  dhlPcbUsd: string
  ajPcb: string
  sellRate: string
  quantity: string
  currency: string
}): SectionAmounts {
  const purchase = optional(input.purchaseUsd)
  const shipping = optional(input.shippingUsd)
  const iva = required(input.ivaFactor)
  const isr = required(input.isrPcb)
  const releaseFactor = required(input.releaseFactor)
  const dhl = optional(input.dhlPcbUsd)
  const aj = required(input.ajPcb)
  if (purchase == null || shipping == null || iva == null || isr == null || releaseFactor == null || dhl == null || aj == null) {
    return blankSection()
  }
  const tax = mulExact(mulExact(purchase + shipping, iva), isr)
  const release = mulExact(tax, releaseFactor) + dhl
  const total = tax + release
  const ajUsd = mulExact(total, aj)
  return finishSection(tax, release, total, ajUsd, input.sellRate, input.quantity, input.currency)
}

/** Assembly service costs. `extraUsd` repeats the AJ amount. */
export function assemblyServiceAmounts(input: {
  costUsd: string
  ivaFactor: string
  isrAssembly: string
  ajAssembly: string
  sellRate: string
  quantity: string
  currency: string
}): SectionAmounts {
  const cost = optional(input.costUsd)
  const iva = required(input.ivaFactor)
  const isr = required(input.isrAssembly)
  const aj = required(input.ajAssembly)
  if (cost == null || iva == null || isr == null || aj == null) return blankSection()
  const tax = mulExact(mulExact(cost, iva), isr)
  const ajUsd = mulExact(tax, aj)
  return finishSection(tax, ajUsd, ajUsd, ajUsd, input.sellRate, input.quantity, input.currency)
}

function required(raw: string): bigint | null {
  if (!raw.trim()) return null
  return parseExact(raw)
}

function optional(raw: string): bigint | null {
  if (!raw.trim()) return 0n
  return parseExact(raw)
}

function show(value: bigint | null): string | null {
  return value == null ? null : roundExactToMoney(value)
}

function convert(
  usd: bigint | null,
  sellRate: string,
  quantity: string,
  currency: string,
): { total: bigint | null; perPiece: bigint | null } {
  if (usd == null) return { total: null, perPiece: null }
  const rate = currency === 'USD' ? parseExact('1') : required(sellRate)
  if (rate == null) return { total: null, perPiece: null }
  const total = mulExact(usd, rate)
  const pieces = pieceCount(quantity)
  return { total, perPiece: pieces == null ? null : total / pieces }
}

function pieceCount(raw: string): bigint | null {
  const trimmed = raw.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const value = BigInt(trimmed)
  return value >= 1n ? value : null
}

function blankSection(): SectionAmounts {
  return { taxUsd: null, extraUsd: null, totalUsd: null, ajUsd: null, totalCurrency: null, perPiece: null }
}

function finishSection(
  tax: bigint,
  extra: bigint,
  total: bigint,
  ajUsd: bigint,
  sellRate: string,
  quantity: string,
  currency: string,
): SectionAmounts {
  const converted = convert(ajUsd, sellRate, quantity, currency)
  return {
    taxUsd: show(tax),
    extraUsd: show(extra),
    totalUsd: show(total),
    ajUsd: show(ajUsd),
    totalCurrency: show(converted.total),
    perPiece: show(converted.perPiece),
  }
}
