import { sellRateLocked } from '@/features/quotes/domain/capture-currency'
import type { Currency } from '@/features/clients/domain/client'
import {
  isPaymentTerms,
  type AssemblyCardInput,
  type AssemblyFormValues,
  type AssemblyInput,
  type CardFormValues,
} from '@/features/quotes/domain/assembly'
import {
  canonicalizeDecimal,
  normalizeDecimalInput,
  parseScaled,
  type DecimalIssueCode,
} from '@/features/quotes/domain/money'

export type AssemblyIssueKey =
  | 'assemblyQuantity'
  | 'assemblyMoney'
  | 'assemblyFactor'
  | 'required'
  | 'positive'
  | 'maxDecimals2'
  | 'maxDecimals4'
  | 'maxDecimals6'
  | 'invalidDecimal'
  | 'tooManyDigits'
  | 'assemblyCount'
  | 'assemblyText'
  | 'assemblyDigikey'
  | 'assemblyCards'
  | 'assemblyTerms'
  | 'exchangeRate'
  | 'usdSellOne'
  | 'validUntil'

export interface AssemblyFieldIssue {
  path: string
  key: AssemblyIssueKey
}

function readSectionFactor(raw: string, path: string, issues: AssemblyFieldIssue[], included: boolean): string | null {
  if (included) return readFactor(raw, path, issues)
  const ignored: AssemblyFieldIssue[] = []
  return readFactor(raw, path, ignored) ?? '1.0000'
}

function readSectionMoney(
  raw: string,
  path: string,
  issues: AssemblyFieldIssue[],
  included: boolean,
  scale = 2,
): string | null {
  if (included) return readMoney(raw, path, issues, true, scale)
  const ignored: AssemblyFieldIssue[] = []
  return readMoney(raw, path, ignored, true, scale) ?? zeroMoney(scale)
}

function zeroMoney(scale: number): string {
  return `0.${'0'.repeat(scale)}`
}

function decimalKey(code: DecimalIssueCode, scale: number): AssemblyIssueKey {
  if (code === 'TOO_MANY_DECIMALS') {
    if (scale <= 2) return 'maxDecimals2'
    if (scale <= 4) return 'maxDecimals4'
    return 'maxDecimals6'
  }
  if (code === 'TOO_MANY_DIGITS') return 'tooManyDigits'
  return 'invalidDecimal'
}

function push(issues: AssemblyFieldIssue[], path: string, key: AssemblyIssueKey): void {
  issues.push({ path, key })
}

function readMoney(
  raw: string,
  path: string,
  issues: AssemblyFieldIssue[],
  blankAsZero: boolean,
  scale = 2,
): string | null {
  const trimmed = raw.trim()
  if (!trimmed) {
    if (blankAsZero) return zeroMoney(scale)
    push(issues, path, 'required')
    return null
  }
  const parsed = canonicalizeDecimal(normalizeDecimalInput(trimmed), scale, 16)
  if (!parsed.ok) {
    push(issues, path, decimalKey(parsed.code, scale))
    return null
  }
  return parsed.value
}

function readFactor(raw: string, path: string, issues: AssemblyFieldIssue[]): string | null {
  const trimmed = raw.trim()
  if (!trimmed) {
    push(issues, path, 'required')
    return null
  }
  const parsed = canonicalizeDecimal(normalizeDecimalInput(trimmed), 4, 5)
  if (!parsed.ok) {
    push(issues, path, decimalKey(parsed.code, 4))
    return null
  }
  return parsed.value
}

function readRate(raw: string, path: string, issues: AssemblyFieldIssue[]): string | null {
  const trimmed = raw.trim()
  if (!trimmed) {
    push(issues, path, 'required')
    return null
  }
  const parsed = canonicalizeDecimal(normalizeDecimalInput(trimmed), 6, 12)
  if (!parsed.ok) {
    push(issues, path, decimalKey(parsed.code, 6))
    return null
  }
  if (parseScaled(parsed.value, 6) <= 0n) {
    push(issues, path, 'positive')
    return null
  }
  return parsed.value
}

function readCount(raw: string, path: string, issues: AssemblyFieldIssue[]): number | null | undefined {
  const trimmed = raw.trim()
  if (!trimmed) return null
  if (!/^\d+$/.test(trimmed)) {
    push(issues, path, 'assemblyCount')
    return undefined
  }
  const value = Number(trimmed)
  if (!Number.isSafeInteger(value) || value > 1_000_000) {
    push(issues, path, 'assemblyCount')
    return undefined
  }
  return value
}

function readText(raw: string, max: number, path: string, issues: AssemblyFieldIssue[]): string | null | undefined {
  const trimmed = raw.trim()
  if (!trimmed) return null
  if (trimmed.length > max) {
    push(issues, path, 'assemblyText')
    return undefined
  }
  return trimmed
}

function readCard(
  card: CardFormValues,
  index: number,
  issues: AssemblyFieldIssue[],
): AssemblyCardInput | null {
  const base = `assembly.cards.${index}`
  const before = issues.length
  const name = readText(card.name, 160, `${base}.name`, issues)
  const components = readComponents(card, index, issues, card.includeComponents)
  const pcb = readPcb(card, index, issues, card.includePcb)
  // An excluded part keeps what was typed but is not validated.
  const bucket = card.includeAssembly ? issues : []
  const serviceName = readText(card.assemblyService.name, 160, `${base}.assemblyService.name`, bucket)
  const serviceLayers = readText(card.assemblyService.layers, 40, `${base}.assemblyService.layers`, bucket)
  const serviceLead = readText(card.assemblyService.leadTime, 120, `${base}.assemblyService.leadTime`, bucket)
  const serviceMpn = readCount(card.assemblyService.mpn, `${base}.assemblyService.mpn`, bucket)
  const serviceSmt = readCount(card.assemblyService.smt, `${base}.assemblyService.smt`, bucket)
  const serviceTh = readCount(card.assemblyService.th, `${base}.assemblyService.th`, bucket)
  const cost = readMoney(card.assemblyService.costUsd, `${base}.assemblyService.costUsd`, bucket, true, 4)
  const serviceOk =
    serviceName !== undefined &&
    serviceLayers !== undefined &&
    serviceLead !== undefined &&
    serviceMpn !== undefined &&
    serviceSmt !== undefined &&
    serviceTh !== undefined &&
    Boolean(cost)
  if (issues.length > before || name == null || !components || !pcb || (card.includeAssembly && !serviceOk)) {
    return null
  }
  return {
    name,
    includeComponents: card.includeComponents,
    includePcb: card.includePcb,
    includeAssembly: card.includeAssembly,
    components,
    pcb,
    assemblyService: {
      name: serviceName ?? null,
      layers: serviceLayers ?? null,
      mpn: serviceMpn ?? null,
      smt: serviceSmt ?? null,
      th: serviceTh ?? null,
      leadTime: serviceLead ?? null,
      costUsd: cost ?? '0.0000',
    },
  }
}

function readComponents(
  card: CardFormValues,
  index: number,
  issues: AssemblyFieldIssue[],
  included: boolean,
): AssemblyCardInput['components'] | null {
  const base = `assembly.cards.${index}`
  const bucket = included ? issues : []
  const excelName = readText(card.components.excelName, 160, `${base}.components.excelName`, bucket)
  const lead = readText(card.components.leadTime, 120, `${base}.components.leadTime`, bucket)
  const mpnCount = readCount(card.components.mpnCount, `${base}.components.mpnCount`, bucket)
  const unavailable = readCount(card.components.unavailableCount, `${base}.components.unavailableCount`, bucket)
  const mouser = readMoney(card.components.mouserUsd, `${base}.components.mouserUsd`, bucket, true, 4)
  const pendingRaw = card.components.pendingDigikeyUsd.trim()
  const pending = pendingRaw ? readMoney(pendingRaw, `${base}.components.pendingDigikeyUsd`, bucket, false, 4) : '0.0000'
  const digikey: { digikeyUsd: string }[] = []
  card.components.digikey.forEach((row, rowIndex) => {
    if (!row.digikeyUsd.trim()) return
    const amount = readMoney(row.digikeyUsd, `${base}.components.digikey.${rowIndex}.digikeyUsd`, bucket, false, 4)
    if (amount) digikey.push({ digikeyUsd: amount })
  })
  if (digikey.length > 50) push(bucket, `${base}.components.digikey`, 'assemblyDigikey')
  if (!included) {
    return {
      excelName: excelName === undefined ? null : excelName,
      mpnCount: mpnCount === undefined ? null : mpnCount,
      unavailableCount: unavailable === undefined ? null : unavailable,
      leadTime: lead === undefined ? null : lead,
      mouserUsd: mouser ?? '0.0000',
      digikey: digikey.slice(0, 50),
    }
  }
  if (excelName === undefined || lead === undefined || mpnCount === undefined || unavailable === undefined || !mouser || !pending) {
    return null
  }
  return { excelName, mpnCount, unavailableCount: unavailable, leadTime: lead, mouserUsd: mouser, digikey }
}

function readPcb(
  card: CardFormValues,
  index: number,
  issues: AssemblyFieldIssue[],
  included: boolean,
): AssemblyCardInput['pcb'] | null {
  const base = `assembly.cards.${index}`
  const bucket = included ? issues : []
  const pcbName = readText(card.pcb.name, 160, `${base}.pcb.name`, bucket)
  const layers = readText(card.pcb.layers, 40, `${base}.pcb.layers`, bucket)
  const size = readText(card.pcb.size, 80, `${base}.pcb.size`, bucket)
  const color = readText(card.pcb.color, 40, `${base}.pcb.color`, bucket)
  const pcbLead = readText(card.pcb.leadTime, 120, `${base}.pcb.leadTime`, bucket)
  const purchase = readMoney(card.pcb.purchaseUsd, `${base}.pcb.purchaseUsd`, bucket, true, 4)
  const shipping = readMoney(card.pcb.shippingUsd, `${base}.pcb.shippingUsd`, bucket, true, 4)
  if (!included) {
    return {
      name: pcbName === undefined ? null : pcbName,
      layers: layers === undefined ? null : layers,
      size: size === undefined ? null : size,
      color: color === undefined ? null : color,
      leadTime: pcbLead === undefined ? null : pcbLead,
      purchaseUsd: purchase ?? '0.0000',
      shippingUsd: shipping ?? '0.0000',
    }
  }
  if (pcbName === undefined || layers === undefined || size === undefined || color === undefined || pcbLead === undefined || !purchase || !shipping) {
    return null
  }
  return { name: pcbName, layers, size, color, leadTime: pcbLead, purchaseUsd: purchase, shippingUsd: shipping }
}

export function readAssemblyInput(
  form: AssemblyFormValues,
  currency: Currency,
  issues: AssemblyFieldIssue[],
): AssemblyInput | null {
  const before = issues.length
  const quantityText = form.quantity.trim()
  let quantity: number | null = null
  if (!/^\d+$/.test(quantityText)) push(issues, 'assembly.quantity', 'assemblyQuantity')
  else {
    const parsed = Number(quantityText)
    if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > 1_000_000) {
      push(issues, 'assembly.quantity', 'assemblyQuantity')
    } else quantity = parsed
  }
  const locked = sellRateLocked(currency, form.captureCurrency)
  const sell = locked
    ? readRate(form.usdSellRate.trim() || '1', 'assembly.usdSellRate', issues)
    : readRate(form.usdSellRate, 'assembly.usdSellRate', issues)
  if (locked && sell && sell !== '1.000000') push(issues, 'assembly.usdSellRate', 'usdSellOne')
  const buy = form.usdBuyRate.trim() ? readRate(form.usdBuyRate, 'assembly.usdBuyRate', issues) : null
  if (!isPaymentTerms(form.paymentTerms)) push(issues, 'assembly.paymentTerms', 'assemblyTerms')
  const issued = form.issuedOn.trim()
  if (issued && !/^\d{4}-\d{2}-\d{2}$/.test(issued)) push(issues, 'assembly.issuedOn', 'validUntil')
  // Shared factors are required while at least one card charges that part.
  const anyComponents = form.cards.some((card) => card.includeComponents)
  const anyPcb = form.cards.some((card) => card.includePcb)
  const isrComponents = readSectionFactor(form.isrComponents, 'assembly.isrComponents', issues, anyComponents)
  const dhlComponents = readSectionMoney(form.dhlComponentsUsd, 'assembly.dhlComponentsUsd', issues, anyComponents, 4)
  const isrPcb = readSectionFactor(form.isrPcb, 'assembly.isrPcb', issues, anyPcb)
  const dhlPcb = readSectionMoney(form.dhlPcbUsd, 'assembly.dhlPcbUsd', issues, anyPcb, 4)
  const isrAssembly = readFactor(form.isrAssembly, 'assembly.isrAssembly', issues)
  const dhlAssembly = readMoney(form.dhlAssemblyUsd, 'assembly.dhlAssemblyUsd', issues, true, 4)
  const ajComponents = readSectionFactor(form.ajComponents, 'assembly.ajComponents', issues, anyComponents)
  const ajDigikey = readSectionFactor(form.ajDigikey, 'assembly.ajDigikey', issues, anyComponents)
  const ajPcb = readSectionFactor(form.ajPcb, 'assembly.ajPcb', issues, anyPcb)
  const ajAssembly = readFactor(form.ajAssembly, 'assembly.ajAssembly', issues)
  const release = readSectionFactor(form.releaseFactor, 'assembly.releaseFactor', issues, anyPcb)
  if (form.cards.length < 1 || form.cards.length > 20) push(issues, 'assembly.cards', 'assemblyCards')
  const cards = form.cards.map((card, index) => readCard(card, index, issues))
  const source = locked ? 'manual' : form.exchangeRateSource
  let exchangeRateDate: string | null = null
  if (source === 'frankfurter') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.exchangeRateDate)) push(issues, 'assembly.exchangeRateDate', 'validUntil')
    else exchangeRateDate = form.exchangeRateDate
  }
  if (
    issues.length > before ||
    quantity == null ||
    !sell ||
    buy === undefined ||
    !isPaymentTerms(form.paymentTerms) ||
    !isrComponents ||
    !dhlComponents ||
    !isrPcb ||
    !dhlPcb ||
    !isrAssembly ||
    !dhlAssembly ||
    !ajComponents ||
    !ajDigikey ||
    !ajPcb ||
    !ajAssembly ||
    !release ||
    cards.some((card) => card == null)
  ) {
    return null
  }
  return {
    quantity,
    captureCurrency: form.captureCurrency,
    usdSellRate: sell,
    usdBuyRate: buy,
    exchangeRateSource: source,
    exchangeRateDate,
    paymentTerms: form.paymentTerms,
    addVat: form.addVat,
    includeComponents: anyComponents,
    includePcb: anyPcb,
    issuedOn: issued || null,
    isrComponents,
    dhlComponentsUsd: dhlComponents,
    isrPcb,
    dhlPcbUsd: dhlPcb,
    isrAssembly,
    dhlAssemblyUsd: dhlAssembly,
    ajComponents,
    ajDigikey,
    ajPcb,
    ajAssembly,
    releaseFactor: release,
    cards: cards.filter((card): card is AssemblyCardInput => card != null),
  }
}
