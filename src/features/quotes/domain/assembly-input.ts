import type { Currency } from '@/features/clients/domain/client'
import {
  canonicalizeDecimal,
  normalizeDecimalInput,
  parseScaled,
} from '@/features/quotes/domain/money'
import type { AssemblyFormValues, AssemblyInput } from '@/features/quotes/domain/assembly'

export type AssemblyIssueKey =
  | 'assemblyQuantity'
  | 'assemblyMoney'
  | 'assemblyFactor'
  | 'assemblyCount'
  | 'assemblyText'
  | 'assemblyDigikey'
  | 'exchangeRate'
  | 'usdSellOne'
  | 'validUntil'

export interface AssemblyFieldIssue {
  path: string
  key: AssemblyIssueKey
}

function push(issues: AssemblyFieldIssue[], path: string, key: AssemblyIssueKey): void {
  issues.push({ path, key })
}

function readMoney(
  raw: string,
  path: string,
  issues: AssemblyFieldIssue[],
  blankAsZero: boolean,
): string | null {
  const trimmed = raw.trim()

  if (!trimmed) {
    if (blankAsZero) {
      return '0.00'
    }

    push(issues, path, 'assemblyMoney')
    return null
  }

  const parsed = canonicalizeDecimal(normalizeDecimalInput(trimmed), 2, 16)

  if (!parsed.ok) {
    push(issues, path, 'assemblyMoney')
    return null
  }

  return parsed.value
}

function readFactor(raw: string, path: string, issues: AssemblyFieldIssue[]): string | null {
  const trimmed = raw.trim()

  if (!trimmed) {
    push(issues, path, 'assemblyFactor')
    return null
  }

  const parsed = canonicalizeDecimal(normalizeDecimalInput(trimmed), 4, 5)

  if (!parsed.ok) {
    push(issues, path, 'assemblyFactor')
    return null
  }

  return parsed.value
}

function readRate(raw: string, path: string, issues: AssemblyFieldIssue[]): string | null {
  const trimmed = raw.trim()

  if (!trimmed) {
    push(issues, path, 'exchangeRate')
    return null
  }

  const parsed = canonicalizeDecimal(normalizeDecimalInput(trimmed), 6, 12)

  if (!parsed.ok) {
    push(issues, path, 'exchangeRate')
    return null
  }

  if (parseScaled(parsed.value, 6) <= 0n) {
    push(issues, path, 'exchangeRate')
    return null
  }

  return parsed.value
}

function readOptionalRate(raw: string, path: string, issues: AssemblyFieldIssue[]): string | null | undefined {
  if (!raw.trim()) {
    return null
  }

  return readRate(raw, path, issues)
}

function readCount(raw: string, path: string, issues: AssemblyFieldIssue[]): number | null | undefined {
  const trimmed = raw.trim()

  if (!trimmed) {
    return null
  }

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

function readText(
  raw: string,
  max: number,
  path: string,
  issues: AssemblyFieldIssue[],
): string | null | undefined {
  const trimmed = raw.trim()

  if (!trimmed) {
    return null
  }

  if (trimmed.length > max) {
    push(issues, path, 'assemblyText')
    return undefined
  }

  return trimmed
}

/**
 * Builds the calculator body. Empty purchase amounts are sent as 0.00.
 * Returns null when any assembly field is invalid; every issue is still recorded.
 */
export function readAssemblyInput(
  form: AssemblyFormValues,
  currency: Currency,
  issues: AssemblyFieldIssue[],
): AssemblyInput | null {
  const before = issues.length
  const quantityText = form.quantity.trim()
  let quantity: number | null = null

  if (!/^\d+$/.test(quantityText)) {
    push(issues, 'assembly.quantity', 'assemblyQuantity')
  } else {
    const parsed = Number(quantityText)

    if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > 1_000_000) {
      push(issues, 'assembly.quantity', 'assemblyQuantity')
    } else {
      quantity = parsed
    }
  }

  const sell =
    currency === 'USD' ? readRate(form.usdSellRate.trim() || '1', 'assembly.usdSellRate', issues) : readRate(form.usdSellRate, 'assembly.usdSellRate', issues)

  if (currency === 'USD' && sell && sell !== '1.000000') {
    push(issues, 'assembly.usdSellRate', 'usdSellOne')
  }

  const buy = readOptionalRate(form.usdBuyRate, 'assembly.usdBuyRate', issues)
  const ivaFactor = readFactor(form.ivaFactor, 'assembly.ivaFactor', issues)
  const isrFactor = readFactor(form.isrFactor, 'assembly.isrFactor', issues)
  const dhlUsd = readMoney(form.dhlUsd, 'assembly.dhlUsd', issues, true)
  const ajComponents = readFactor(form.ajComponents, 'assembly.ajComponents', issues)
  const ajDigikey = readFactor(form.ajDigikey, 'assembly.ajDigikey', issues)
  const ajPcb = readFactor(form.ajPcb, 'assembly.ajPcb', issues)
  const ajAssembly = readFactor(form.ajAssembly, 'assembly.ajAssembly', issues)
  const releaseFactor = readFactor(form.releaseFactor, 'assembly.releaseFactor', issues)
  const mouserUsd = readMoney(form.components.mouserUsd, 'assembly.components.mouserUsd', issues, true)
  const purchaseUsd = readMoney(form.pcb.purchaseUsd, 'assembly.pcb.purchaseUsd', issues, true)
  const shippingUsd = readMoney(form.pcb.shippingUsd, 'assembly.pcb.shippingUsd', issues, true)
  const costUsd = readMoney(form.assemblyService.costUsd, 'assembly.assemblyService.costUsd', issues, true)

  const digikey: { digikeyUsd: string }[] = []

  form.components.digikey.forEach((row, index) => {
    if (!row.digikeyUsd.trim()) {
      return
    }

    const amount = readMoney(row.digikeyUsd, `assembly.components.digikey.${index}.digikeyUsd`, issues, false)

    if (amount) {
      digikey.push({ digikeyUsd: amount })
    }
  })

  if (digikey.length > 50) {
    push(issues, 'assembly.components.digikey', 'assemblyDigikey')
  }

  const source = currency === 'USD' ? 'manual' : form.exchangeRateSource
  let exchangeRateDate: string | null = null

  if (source === 'frankfurter') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.exchangeRateDate)) {
      push(issues, 'assembly.exchangeRateDate', 'validUntil')
    } else {
      exchangeRateDate = form.exchangeRateDate
    }
  }

  const excelName = readText(form.components.excelName, 160, 'assembly.components.excelName', issues)
  const componentsLead = readText(form.components.leadTime, 120, 'assembly.components.leadTime', issues)
  const mpnCount = readCount(form.components.mpnCount, 'assembly.components.mpnCount', issues)
  const unavailableCount = readCount(
    form.components.unavailableCount,
    'assembly.components.unavailableCount',
    issues,
  )
  const pcbName = readText(form.pcb.name, 160, 'assembly.pcb.name', issues)
  const pcbLayers = readText(form.pcb.layers, 40, 'assembly.pcb.layers', issues)
  const pcbSize = readText(form.pcb.size, 80, 'assembly.pcb.size', issues)
  const pcbColor = readText(form.pcb.color, 40, 'assembly.pcb.color', issues)
  const pcbLead = readText(form.pcb.leadTime, 120, 'assembly.pcb.leadTime', issues)
  const imageFilename = readText(form.pcb.imageFilename, 200, 'assembly.pcb.imageFilename', issues)
  const serviceName = readText(form.assemblyService.name, 160, 'assembly.assemblyService.name', issues)
  const serviceLayers = readText(form.assemblyService.layers, 40, 'assembly.assemblyService.layers', issues)
  const serviceLead = readText(form.assemblyService.leadTime, 120, 'assembly.assemblyService.leadTime', issues)
  const serviceMpn = readCount(form.assemblyService.mpn, 'assembly.assemblyService.mpn', issues)
  const serviceSmt = readCount(form.assemblyService.smt, 'assembly.assemblyService.smt', issues)
  const serviceTh = readCount(form.assemblyService.th, 'assembly.assemblyService.th', issues)

  if (
    issues.length > before ||
    quantity == null ||
    !sell ||
    buy === undefined ||
    !ivaFactor ||
    !isrFactor ||
    !dhlUsd ||
    !ajComponents ||
    !ajDigikey ||
    !ajPcb ||
    !ajAssembly ||
    !releaseFactor ||
    !mouserUsd ||
    !purchaseUsd ||
    !shippingUsd ||
    !costUsd ||
    excelName === undefined ||
    componentsLead === undefined ||
    mpnCount === undefined ||
    unavailableCount === undefined ||
    pcbName === undefined ||
    pcbLayers === undefined ||
    pcbSize === undefined ||
    pcbColor === undefined ||
    pcbLead === undefined ||
    imageFilename === undefined ||
    serviceName === undefined ||
    serviceLayers === undefined ||
    serviceLead === undefined ||
    serviceMpn === undefined ||
    serviceSmt === undefined ||
    serviceTh === undefined
  ) {
    return null
  }

  return {
    quantity,
    usdSellRate: sell,
    usdBuyRate: buy,
    exchangeRateSource: source,
    exchangeRateDate,
    paymentTerms: form.paymentTerms,
    showVatLegend: form.showVatLegend,
    ivaFactor,
    isrFactor,
    dhlUsd,
    ajComponents,
    ajDigikey,
    ajPcb,
    ajAssembly,
    releaseFactor,
    includeComponents: form.includeComponents,
    includePcb: form.includePcb,
    components: {
      excelName,
      mpnCount,
      unavailableCount,
      leadTime: componentsLead,
      mouserUsd,
      digikey,
    },
    pcb: {
      name: pcbName,
      layers: pcbLayers,
      size: pcbSize,
      color: pcbColor,
      leadTime: pcbLead,
      imageFilename,
      purchaseUsd,
      shippingUsd,
    },
    assemblyService: {
      name: serviceName,
      layers: serviceLayers,
      mpn: serviceMpn,
      smt: serviceSmt,
      th: serviceTh,
      leadTime: serviceLead,
      costUsd,
    },
  }
}
