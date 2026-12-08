import {
  canonicalizeDecimal,
  formatScaled,
  normalizeDecimalInput,
  parseScaled,
  roundHalfAwayFromZero,
} from '@/features/quotes/domain/money'

/**
 * Same steps as AJ-Platform-Backend `calculateAssembly` and CONTRATO_ENSAMBLES_V2:
 * half away from zero, 2 decimals, rounding after each multiply.
 *
 * Mouser IVA = round(cost × iva, 2)
 * Mouser AJ  = round(IVA × ajComponents, 2)
 * Digikey AJ = round(round((cost + taxes + dhl) × iva, 2) × ajDigikey, 2)
 * Total USD  = Mouser AJ + sum of Digikey AJ
 * Total currency = round(total USD × fx, 2). fx is 1 when the quote is USD, otherwise the sell rate.
 * Per piece = round(total currency / quantity, 2)
 */
export interface ComponentAmounts {
  mouserIvaUsd: string | null
  mouserAjUsd: string | null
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
  const iva = factor(input.ivaFactor)
  const ajComponents = factor(input.ajComponents)
  const ajDigikey = factor(input.ajDigikey)
  const dhl = money(input.dhlComponentsUsd) ?? 0n
  const mouser = money(input.mouserUsd)
  const mouserIva = mouser != null && iva != null ? mulFactor(mouser, iva) : null
  const mouserAj = mouserIva != null && ajComponents != null ? mulFactor(mouserIva, ajComponents) : null

  const digikeyAj = input.digikey.map((row) => {
    if (!row.digikeyUsd.trim() && !row.taxesEuaUsd.trim()) return null
    const cost = money(row.digikeyUsd)
    const taxes = money(row.taxesEuaUsd || '0')
    if (cost == null || taxes == null || iva == null || ajDigikey == null) return null
    const base = cost + taxes + dhl
    return mulFactor(mulFactor(base, iva), ajDigikey)
  })

  const parts = [mouserAj, ...digikeyAj].filter((value): value is bigint => value != null)
  const totalUsd = parts.length > 0 ? parts.reduce((sum, value) => sum + value, 0n) : null
  const rate = input.currency === 'USD' ? 1_000_000n : rateOf(input.sellRate)
  const totalCurrency = totalUsd != null && rate != null ? mulRate(totalUsd, rate) : null
  const pieces = pieceCount(input.quantity)
  const perPiece = totalCurrency != null && pieces != null ? divideMoney(totalCurrency, pieces) : null

  return {
    mouserIvaUsd: mouserIva == null ? null : formatScaled(mouserIva, 2),
    mouserAjUsd: mouserAj == null ? null : formatScaled(mouserAj, 2),
    digikeyAjUsd: digikeyAj.map((value) => (value == null ? null : formatScaled(value, 2))),
    totalUsd: totalUsd == null ? null : formatScaled(totalUsd, 2),
    totalCurrency: totalCurrency == null ? null : formatScaled(totalCurrency, 2),
    perPiece: perPiece == null ? null : formatScaled(perPiece, 2),
  }
}

function money(raw: string): bigint | null {
  const parsed = canonicalizeDecimal(normalizeDecimalInput(raw), 2, 16)
  return parsed.ok ? parseScaled(parsed.value, 2) : null
}

function factor(raw: string): bigint | null {
  const parsed = canonicalizeDecimal(normalizeDecimalInput(raw), 4, 5)
  return parsed.ok ? parseScaled(parsed.value, 4) : null
}

function rateOf(raw: string): bigint | null {
  const parsed = canonicalizeDecimal(normalizeDecimalInput(raw), 6, 12)
  if (!parsed.ok || parseScaled(parsed.value, 6) <= 0n) return null
  return parseScaled(parsed.value, 6)
}

function pieceCount(raw: string): bigint | null {
  const trimmed = raw.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const value = BigInt(trimmed)
  return value >= 1n ? value : null
}

function mulFactor(cents: bigint, factorScale4: bigint): bigint {
  return roundHalfAwayFromZero(cents * factorScale4, 6, 2)
}

function mulRate(cents: bigint, rateScale6: bigint): bigint {
  return roundHalfAwayFromZero(cents * rateScale6, 8, 2)
}

function divideMoney(cents: bigint, quantity: bigint): bigint {
  const quotient = cents / quantity
  const remainder = cents % quantity
  return remainder * 2n >= quantity ? quotient + 1n : quotient
}

export interface SectionAmounts {
  taxUsd: string | null
  extraUsd: string | null
  totalUsd: string | null
  ajUsd: string | null
  totalCurrency: string | null
  perPiece: string | null
}

/** PCB costs from CONTRATO_ENSAMBLES_V2. `extraUsd` is the release amount. */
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
  const purchase = money(input.purchaseUsd) ?? 0n
  const shipping = money(input.shippingUsd) ?? 0n
  const iva = factor(input.ivaFactor)
  const isr = factor(input.isrPcb)
  const releaseFactor = factor(input.releaseFactor)
  const dhl = money(input.dhlPcbUsd) ?? 0n
  const aj = factor(input.ajPcb)
  if (iva == null || isr == null || releaseFactor == null || aj == null) {
    return blankSection()
  }
  if (money(input.purchaseUsd) == null && input.purchaseUsd.trim()) return blankSection()
  if (money(input.shippingUsd) == null && input.shippingUsd.trim()) return blankSection()
  const tax = mulTwoFactors(purchase + shipping, iva, isr)
  const release = mulFactor(tax, releaseFactor) + dhl
  const total = tax + release
  const ajUsd = mulFactor(total, aj)
  return finishSection(tax, release, total, ajUsd, input.sellRate, input.quantity, input.currency)
}

/** Assembly service costs from CONTRATO_ENSAMBLES_V2. `extraUsd` is the AJ amount. */
export function assemblyServiceAmounts(input: {
  costUsd: string
  ivaFactor: string
  isrAssembly: string
  ajAssembly: string
  sellRate: string
  quantity: string
  currency: string
}): SectionAmounts {
  const cost = money(input.costUsd) ?? 0n
  const iva = factor(input.ivaFactor)
  const isr = factor(input.isrAssembly)
  const aj = factor(input.ajAssembly)
  if (iva == null || isr == null || aj == null) return blankSection()
  if (money(input.costUsd) == null && input.costUsd.trim()) return blankSection()
  const tax = mulTwoFactors(cost, iva, isr)
  const ajUsd = mulFactor(tax, aj)
  return finishSection(tax, ajUsd, ajUsd, ajUsd, input.sellRate, input.quantity, input.currency)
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
  const rate = currency === 'USD' ? 1_000_000n : rateOf(sellRate)
  const totalCurrency = rate == null ? null : mulRate(ajUsd, rate)
  const pieces = pieceCount(quantity)
  const perPiece = totalCurrency != null && pieces != null ? divideMoney(totalCurrency, pieces) : null
  return {
    taxUsd: formatScaled(tax, 2),
    extraUsd: formatScaled(extra, 2),
    totalUsd: formatScaled(total, 2),
    ajUsd: formatScaled(ajUsd, 2),
    totalCurrency: totalCurrency == null ? null : formatScaled(totalCurrency, 2),
    perPiece: perPiece == null ? null : formatScaled(perPiece, 2),
  }
}

function mulTwoFactors(cents: bigint, leftScale4: bigint, rightScale4: bigint): bigint {
  return roundHalfAwayFromZero(cents * leftScale4 * rightScale4, 10, 2)
}
