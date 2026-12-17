import type { AssemblyCalculation } from '@/features/quotes/domain/assembly'
import { convertCaptured } from '@/features/quotes/domain/capture-currency'
import { EXACT_SCALE, formatScaled, mulExact, parseExact, roundExactToMoney, roundHalfAwayFromZero } from '@/features/quotes/domain/money'
import type { QuotePreview } from '@/features/quotes/domain/preview'

/**
 * Local assembly amounts. Each step keeps the previous unrounded value.
 * Only the strings returned here are rounded to 2 decimals, half away from zero.
 *
 * Mouser IVA = cost × iva. ISR is not applied to Mouser.
 * Mouser AJ  = IVA × ajComponents
 * Digikey tax = cost × iva × isr + dhl. AJ = that tax × ajDigikey.
 * Added Digikey rows sum into the total. A pending row is shown and does not sum.
 * Total USD  = Mouser AJ + sum of added Digikey AJ
 * Total currency = total captured converted to the quote currency (see convertCaptured)
 * Per piece = total currency / quantity
 */
export interface ComponentAmounts {
  mouserIvaUsd: string | null
  mouserAjUsd: string | null
  digikeyTaxUsd: (string | null)[]
  digikeyAjUsd: (string | null)[]
  pendingDigikeyTaxUsd: string | null
  pendingDigikeyAjUsd: string | null
  totalUsd: string | null
  totalCurrency: string | null
  perPiece: string | null
  /** Per piece at 4 decimals, so quantity × price rounds to the currency total. */
  previewUnitPrice: string | null
}

export function componentAmounts(input: {
  mouserUsd: string
  ivaFactor: string
  isrComponents: string
  ajComponents: string
  ajDigikey: string
  dhlComponentsUsd: string
  digikey: readonly { digikeyUsd: string }[]
  pendingDigikeyUsd?: string
  sellRate: string
  quantity: string
  currency: string
  /** Currency the costs are captured in. Defaults to USD. */
  captureCurrency?: string
}): ComponentAmounts {
  const iva = required(input.ivaFactor)
  const isr = required(input.isrComponents)
  const ajComponents = required(input.ajComponents)
  const ajDigikey = required(input.ajDigikey)
  const dhl = optional(input.dhlComponentsUsd)
  const mouser = required(input.mouserUsd)
  const mouserIva = mouser != null && iva != null ? mulExact(mouser, iva) : null
  const mouserAj = mouserIva != null && ajComponents != null ? mulExact(mouserIva, ajComponents) : null
  const digikey = input.digikey.map((row) => priceDigikey(row.digikeyUsd, iva, isr, dhl, ajDigikey))
  const pending = priceDigikey(input.pendingDigikeyUsd ?? '', iva, isr, dhl, ajDigikey)
  const parts = [mouserAj, ...digikey.map((row) => row?.aj ?? null)].filter((value): value is bigint => value != null)
  const totalUsd = parts.length > 0 ? parts.reduce((sum, value) => sum + value, 0n) : null
  const converted = convert(totalUsd, input.sellRate, input.quantity, input.currency, input.captureCurrency ?? 'USD')

  return {
    mouserIvaUsd: show(mouserIva),
    mouserAjUsd: show(mouserAj),
    digikeyTaxUsd: digikey.map((row) => show(row?.tax ?? null)),
    digikeyAjUsd: digikey.map((row) => show(row?.aj ?? null)),
    pendingDigikeyTaxUsd: show(pending?.tax ?? null),
    pendingDigikeyAjUsd: show(pending?.aj ?? null),
    totalUsd: show(totalUsd),
    totalCurrency: show(converted.total),
    perPiece: show(converted.perPiece),
    previewUnitPrice: converted.perPiece == null ? null : formatScaled(roundHalfAwayFromZero(converted.perPiece, EXACT_SCALE, 4), 4),
  }
}

function priceDigikey(
  raw: string,
  iva: bigint | null,
  isr: bigint | null,
  dhl: bigint | null,
  ajDigikey: bigint | null,
): { tax: bigint; aj: bigint } | null {
  if (!raw.trim()) return null
  const cost = required(raw)
  if (cost == null || iva == null || isr == null || dhl == null || ajDigikey == null) return null
  const tax = mulExact(mulExact(cost, iva), isr) + dhl
  return { tax, aj: mulExact(tax, ajDigikey) }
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
  captureCurrency?: string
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
  return finishSection(tax, release, total, ajUsd, input.sellRate, input.quantity, input.currency, input.captureCurrency ?? 'USD')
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
  captureCurrency?: string
}): SectionAmounts {
  const cost = optional(input.costUsd)
  const iva = required(input.ivaFactor)
  const isr = required(input.isrAssembly)
  const aj = required(input.ajAssembly)
  if (cost == null || iva == null || isr == null || aj == null) return blankSection()
  const tax = mulExact(mulExact(cost, iva), isr)
  const ajUsd = mulExact(tax, aj)
  return finishSection(tax, ajUsd, ajUsd, ajUsd, input.sellRate, input.quantity, input.currency, input.captureCurrency ?? 'USD')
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
  captureCurrency: string,
): { total: bigint | null; perPiece: bigint | null } {
  if (usd == null) return { total: null, perPiece: null }
  const total = convertCaptured(usd, currency, captureCurrency, sellRate)
  if (total == null) return { total: null, perPiece: null }
  const pieces = pieceCount(quantity)
  return { total, perPiece: pieces == null ? null : total / pieces }
}

function pieceCount(raw: string): bigint | null {
  const trimmed = raw.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const value = BigInt(trimmed)
  return value >= 1n ? value : null
}

export interface ComponentQuoteSource {
  addVat: boolean
  isrComponents: string
  dhlComponentsUsd: string
  ajComponents: string
  ajDigikey: string
  usdSellRate: string
  captureCurrency?: string
  quantity: number | string
  cards: readonly {
    includeComponents?: boolean
    components: { mouserUsd: string; digikey: readonly { digikeyUsd: string }[] }
  }[]
}

/** Component lines in the preview use Mouser AJ plus every Digikey row that was added. */
export function withDigikeyInCalculation(
  calculation: AssemblyCalculation,
  source: ComponentQuoteSource,
  currency: string,
  vatRate = '0.1600',
): AssemblyCalculation {
  // One components line per card that charges components, in card order.
  const charges = source.cards.filter((card) => card.includeComponents !== false).map((card) =>
    componentAmounts({
      mouserUsd: card.components.mouserUsd,
      ivaFactor: source.addVat ? '1.16' : '1',
      isrComponents: source.isrComponents,
      ajComponents: source.ajComponents,
      ajDigikey: source.ajDigikey,
      dhlComponentsUsd: source.dhlComponentsUsd,
      digikey: card.components.digikey,
      sellRate: source.usdSellRate,
      quantity: String(source.quantity),
      currency,
      captureCurrency: source.captureCurrency,
    }),
  )
  let lineIndex = 0
  const lines = calculation.lines.map((line) => {
    if (line.calcSection !== 'components') return line
    const charge = charges[lineIndex++]
    if (!charge?.totalCurrency || !charge.previewUnitPrice) return line
    return { ...line, unitPrice: charge.previewUnitPrice, lineTotal: charge.totalCurrency }
  })
  const preview = calculation.preview
    ? replaceComponentRows(calculation.preview, charges, vatRate)
    : null
  return {
    ...calculation,
    lines,
    preview,
    subtotal: preview?.subtotal ?? calculation.subtotal,
    vatAmount: preview?.vatAmount ?? calculation.vatAmount,
    total: preview?.total ?? calculation.total,
  }
}

export function withDigikeyInPreview(
  preview: QuotePreview,
  source: ComponentQuoteSource,
  currency: string,
  vatRate = '0.1600',
): QuotePreview {
  const charges = source.cards.filter((card) => card.includeComponents !== false).map((card) =>
    componentAmounts({
      mouserUsd: card.components.mouserUsd,
      ivaFactor: source.addVat ? '1.16' : '1',
      isrComponents: source.isrComponents,
      ajComponents: source.ajComponents,
      ajDigikey: source.ajDigikey,
      dhlComponentsUsd: source.dhlComponentsUsd,
      digikey: card.components.digikey,
      sellRate: source.usdSellRate,
      quantity: String(source.quantity),
      currency,
      captureCurrency: source.captureCurrency,
    }),
  )
  return replaceComponentRows(preview, charges, vatRate)
}

function replaceComponentRows(
  preview: QuotePreview,
  charges: readonly ComponentAmounts[],
  vatRate: string,
): QuotePreview {
  let index = 0
  let delta = 0n
  const rows = preview.rows.map((row) => {
    if (row.kind !== 'components') return row
    const charge = charges[index++]
    if (!charge?.totalCurrency || !charge.previewUnitPrice) return row
    const previous = parseExact(row.lineTotal)
    const next = parseExact(charge.totalCurrency)
    if (previous != null && next != null) delta += next - previous
    return { ...row, unitPrice: charge.previewUnitPrice, lineTotal: charge.totalCurrency }
  })
  const subtotalExact = parseExact(preview.subtotal)
  if (delta === 0n || subtotalExact == null) return { ...preview, rows }
  const subtotal = subtotalExact + delta
  const rate = parseExact(vatRate)
  const vat = preview.addVat || rate == null ? 0n : mulExact(subtotal, rate)
  return {
    ...preview,
    rows,
    subtotal: roundExactToMoney(subtotal),
    vatAmount: roundExactToMoney(vat),
    total: roundExactToMoney(subtotal + vat),
  }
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
  captureCurrency: string,
): SectionAmounts {
  const converted = convert(ajUsd, sellRate, quantity, currency, captureCurrency)
  return {
    taxUsd: show(tax),
    extraUsd: show(extra),
    totalUsd: show(total),
    ajUsd: show(ajUsd),
    totalCurrency: show(converted.total),
    perPiece: show(converted.perPiece),
  }
}
