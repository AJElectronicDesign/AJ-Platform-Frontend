import { sellRateLocked } from '@/features/quotes/domain/capture-currency'
import type { Currency } from '@/features/clients/domain/client'
import {
  canonicalizeDecimal,
  normalizeDecimalInput,
  parseExchangeRate,
  parseQuantity,
  parseUnitPrice,
  percentToVatRate,
  priceQuote,
  type LineInput,
} from '@/features/quotes/domain/money'
import { readAssemblyInput, type AssemblyFieldIssue } from '@/features/quotes/domain/assembly-input'
import { isDeliveryDays, type LineQuoteInput, type LineQuoteLineInput } from '@/features/quotes/domain/line-quote'
import {
  QUOTE_MAX_ITEMS,
  isQuoteType,
  type CreateQuotePayload,
  type PatchQuotePayload,
  type QuoteFormValues,
  type QuoteItemInput,
  type QuoteType,
} from '@/features/quotes/domain/quote'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export type QuoteValidationMessageKey =
  | 'client'
  | 'type'
  | 'projectName'
  | 'attentionTo'
  | 'requestedByName'
  | 'requestedByEmail'
  | 'currency'
  | 'exchangeRate'
  | 'deliveryTime'
  | 'deliveryDays'
  | 'validUntil'
  | 'notes'
  | 'vatRate'
  | 'itemDescription'
  | 'itemQuantity'
  | 'itemUnitPrice'
  | 'tooManyItems'
  | 'overflow'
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
  | 'review'
  | 'assemblyCount'
  | 'assemblyText'
  | 'assemblyDigikey'
  | 'assemblyCards'
  | 'assemblyTerms'
  | 'usdSellOne'

export interface QuoteValidationIssue {
  path: string
  key: QuoteValidationMessageKey
}

type ParsedText = { ok: true; value: string | null } | { ok: false }

function isCurrency(value: string): value is Currency {
  return value === 'MXN' || value === 'USD'
}

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }

  const year = Number(value.slice(0, 4))
  const month = Number(value.slice(5, 7))
  const day = Number(value.slice(8, 10))
  const utc = new Date(Date.UTC(year, month - 1, day))

  return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day
}

function readText(
  value: string,
  max: number,
  path: string,
  key: QuoteValidationMessageKey,
  issues: QuoteValidationIssue[],
  required: boolean,
): ParsedText {
  const trimmed = value.trim()

  if (!trimmed) {
    if (required) {
      issues.push({ path, key })
    }

    return required ? { ok: false } : { ok: true, value: null }
  }

  if (trimmed.length > max) {
    issues.push({ path, key })
    return { ok: false }
  }

  return { ok: true, value: trimmed }
}

interface HeaderFields {
  type: QuoteType
  projectName: string | null
  attentionTo: string
  currency: Currency
  exchangeRate: string | null
  deliveryTime: string | null
  validUntil: string | null
  notes: string | null
  includeVat: boolean
  vatRate: string
  items: QuoteItemInput[]
  lineQuote: LineQuoteInput | null
  contactId: string | null
  contactName: string | null
  contactEmail: string | null
}

function readFactor(raw: string, path: string, issues: QuoteValidationIssue[]): string | null {
  const trimmed = raw.trim()
  if (!trimmed) {
    issues.push({ path, key: 'required' })
    return null
  }
  const parsed = canonicalizeDecimal(normalizeDecimalInput(trimmed), 4, 5)
  if (!parsed.ok) {
    issues.push({ path, key: parsed.code === 'TOO_MANY_DECIMALS' ? 'maxDecimals4' : 'invalidDecimal' })
    return null
  }
  return parsed.value
}

function readHeader(
  input: QuoteFormValues,
  issues: QuoteValidationIssue[],
  assemblyMode: boolean,
  serviceMode: boolean,
): HeaderFields | null {
  if (!isQuoteType(input.type)) {
    issues.push({ path: 'type', key: 'type' })
  }

  const projectName = readText(input.projectName, 200, 'projectName', 'projectName', issues, false)
  const attentionTo = readText(input.attentionTo, 200, 'attentionTo', 'attentionTo', issues, true)
  const deliveryTime = serviceMode
    ? { ok: true as const, value: /^(30|60|90|120)$/.test(input.deliveryTime) ? input.deliveryTime : null }
    : readText(input.deliveryTime, 200, 'deliveryTime', 'deliveryTime', issues, false)
  const deliveryValue = deliveryTime.ok ? deliveryTime.value : null
  if (serviceMode && !deliveryValue) issues.push({ path: 'deliveryTime', key: 'deliveryDays' })
  const notes = serviceMode
    ? { ok: true as const, value: null }
    : readText(input.notes, 2000, 'notes', 'notes', issues, false)

  if (!isCurrency(input.currency)) {
    issues.push({ path: 'currency', key: 'currency' })
  }

  let exchangeRate: string | null = null
  let usdBuyRate: string | null = null

  if (serviceMode || (!assemblyMode && input.exchangeRate.trim())) {
    const parsed = parseExchangeRate(input.exchangeRate)

    if (!parsed.ok) {
      issues.push({ path: 'exchangeRate', key: 'exchangeRate' })
    } else {
      exchangeRate = parsed.value
    }
  }

  if (serviceMode && input.usdBuyRate.trim()) {
    const parsed = parseExchangeRate(input.usdBuyRate)
    if (!parsed.ok) issues.push({ path: 'usdBuyRate', key: 'exchangeRate' })
    else usdBuyRate = parsed.value
  }

  const isrFactor = serviceMode ? readFactor(input.isrFactor, 'isrFactor', issues) : null
  const ajFactor = serviceMode ? readFactor(input.ajFactor, 'ajFactor', issues) : null
  let issuedOn: string | null = null
  if (serviceMode) {
    const issued = input.issuedOn.trim()
    if (!issued) issues.push({ path: 'issuedOn', key: 'required' })
    else if (!isIsoDate(issued)) issues.push({ path: 'issuedOn', key: 'validUntil' })
    else issuedOn = issued
  }

  const validUntilText = input.validUntil.trim()
  let validUntil: string | null = null

  if (validUntilText) {
    if (!isIsoDate(validUntilText)) {
      issues.push({ path: 'validUntil', key: 'validUntil' })
    } else {
      validUntil = validUntilText
    }
  }

  const rate = assemblyMode || serviceMode ? { ok: true as const, value: serviceMode ? '0.1600' : '0.0000' } : percentToVatRate(input.vatPercent)

  if (!rate.ok) {
    issues.push({ path: 'vatRate', key: 'vatRate' })
  }

  const contactId = input.requestedByContactId.trim()
  let contactName: string | null = null
  let contactEmail: string | null = null

  if (!contactId) {
    const name = readText(input.requestedByName, 200, 'requestedByName', 'requestedByName', issues, false)
    const emailText = input.requestedByEmail.trim()

    if (name.ok) {
      contactName = name.value
    }

    if (emailText) {
      if (emailText.length > 320 || !EMAIL.test(emailText)) {
        issues.push({ path: 'requestedByEmail', key: 'requestedByEmail' })
      } else {
        contactEmail = emailText
      }
    }
  }

  const items: QuoteItemInput[] = []
  const lines: LineQuoteLineInput[] = []
  let itemFailed = false

  for (let index = 0; index < input.items.length; index += 1) {
    const line = input.items[index]

    if (!line) {
      continue
    }

    const description = line.description.trim()
    const quantityText = line.quantity.trim()
    const unitPriceText = line.unitPrice.trim()

    if (!description && !quantityText && !unitPriceText) {
      continue
    }

    if (!description || description.length > 500) {
      issues.push({ path: `items.${index}.description`, key: 'itemDescription' })
      itemFailed = true
    }

    const quantity = quantityText ? parseQuantity(line.quantity) : null
    const unitPrice = unitPriceText ? parseUnitPrice(line.unitPrice) : null

    if (!quantity?.ok) {
      issues.push({ path: `items.${index}.quantity`, key: 'itemQuantity' })
      itemFailed = true
    }

    if (!unitPrice?.ok) {
      issues.push({ path: `items.${index}.unitPrice`, key: 'itemUnitPrice' })
      itemFailed = true
    }

    if (description && description.length <= 500 && quantity?.ok && unitPrice?.ok) {
      const row = { description, quantity: quantity.value, unitPrice: unitPrice.value }
      if (serviceMode) lines.push(row)
      else items.push(row)
    }
  }

  const capturedCount = serviceMode ? lines.length : items.length
  if (serviceMode && capturedCount === 0 && !itemFailed) {
    issues.push({ path: 'items', key: 'required' })
    itemFailed = true
  }
  if (capturedCount > QUOTE_MAX_ITEMS) {
    issues.push({ path: 'items', key: 'tooManyItems' })
    itemFailed = true
  }

  let lineQuote: LineQuoteInput | null = null
  const days = deliveryValue ? Number(deliveryValue) : Number.NaN
  if (
    serviceMode &&
    !itemFailed &&
    exchangeRate &&
    issuedOn &&
    isrFactor &&
    ajFactor &&
    isDeliveryDays(days) &&
    isCurrency(input.currency)
  ) {
    const captureCurrency = input.captureCurrency || input.currency
    const locked = sellRateLocked(input.currency, captureCurrency)
    if (locked && exchangeRate !== '1.000000') {
      issues.push({ path: 'exchangeRate', key: 'usdSellOne' })
    } else {
      const source = locked ? 'manual' : input.exchangeRateSource
      let exchangeRateDate: string | null = null
      if (source === 'frankfurter') {
        if (!isIsoDate(input.exchangeRateDate)) issues.push({ path: 'exchangeRate', key: 'validUntil' })
        else exchangeRateDate = input.exchangeRateDate
      }
      if (source !== 'frankfurter' || exchangeRateDate) {
        lineQuote = {
          captureCurrency,
          usdSellRate: exchangeRate,
          usdBuyRate,
          exchangeRateSource: source,
          exchangeRateDate,
          issuedOn,
          deliveryDays: days,
          addVat: input.addVat,
          isrFactor,
          ajFactor,
          lines,
        }
      }
    }
  }

  if (
    issues.length > 0 ||
    itemFailed ||
    !isQuoteType(input.type) ||
    !attentionTo.ok ||
    !attentionTo.value ||
    !projectName.ok ||
    !deliveryTime.ok ||
    (serviceMode && !deliveryValue) ||
    (serviceMode && !issuedOn) ||
    (serviceMode && !isrFactor) ||
    (serviceMode && !ajFactor) ||
    (serviceMode && !lineQuote) ||
    !notes.ok ||
    !isCurrency(input.currency) ||
    !rate.ok
  ) {
    return null
  }

  if (!serviceMode && !itemFailed && items.length > 0 && items.length <= QUOTE_MAX_ITEMS) {
    const priced = priceQuote(
      items.map((item): LineInput => ({ description: item.description, quantity: item.quantity, unitPrice: item.unitPrice })),
      assemblyMode ? false : input.includeVat,
      rate.value,
    )

    if (!priced.ok) {
      issues.push({
        path: priced.failure.path === 'total' ? 'items' : priced.failure.path,
        key: 'overflow',
      })
      return null
    }
  }

  return {
    type: input.type,
    projectName: projectName.value,
    attentionTo: attentionTo.value,
    currency: input.currency,
    exchangeRate,
    deliveryTime: serviceMode ? null : deliveryValue,
    validUntil: serviceMode ? null : validUntil,
    notes: notes.value,
    includeVat: assemblyMode ? false : input.includeVat,
    vatRate: rate.value,
    items,
    lineQuote,
    contactId: contactId || null,
    contactName,
    contactEmail,
  }
}

function requestedBy(header: HeaderFields): {
  requestedByContactId: string | null
  requestedByName?: string | null
  requestedByEmail?: string | null
} {
  if (header.contactId) {
    return { requestedByContactId: header.contactId }
  }

  return {
    requestedByContactId: null,
    requestedByName: header.contactName,
    requestedByEmail: header.contactEmail,
  }
}

export function parseCreateQuote(
  input: QuoteFormValues,
): { ok: true; payload: CreateQuotePayload } | { ok: false; issues: QuoteValidationIssue[] } {
  const issues: QuoteValidationIssue[] = []

  if (!input.clientId.trim()) {
    issues.push({ path: 'clientId', key: 'client' })
  }

  const assemblyMode = input.type === 'assemblies'
  const serviceMode = input.type === 'projects' || input.type === 'services_material'
  const assembly = readAssemblyFields(input, issues)
  const header = readHeader(input, issues, assemblyMode, serviceMode)

  if (!header || !assembly.ok || issues.length > 0 || !input.clientId.trim()) {
    return { ok: false, issues }
  }

  return {
    ok: true,
    payload: {
      clientId: input.clientId.trim(),
      type: header.type,
      projectName: header.projectName,
      ...requestedBy(header),
      attentionTo: header.attentionTo,
      currency: header.currency,
      exchangeRate: assemblyMode ? assembly.exchangeRate : header.exchangeRate,
      ...(serviceMode
        ? { validUntil: null, notes: null, lineQuote: header.lineQuote ?? undefined }
        : {
            deliveryTime: header.deliveryTime,
            validUntil: header.validUntil,
            notes: header.notes,
            includeVat: header.includeVat,
            vatRate: header.vatRate,
            items: header.items,
          }),
      ...(assembly.input ? { assembly: assembly.input } : {}),
    },
  }
}

export function parsePatchQuote(
  input: QuoteFormValues,
  version: string,
): { ok: true; payload: PatchQuotePayload } | { ok: false; issues: QuoteValidationIssue[] } {
  const issues: QuoteValidationIssue[] = []
  const assemblyMode = input.type === 'assemblies'
  const serviceMode = input.type === 'projects' || input.type === 'services_material'
  const assembly = readAssemblyFields(input, issues)
  const header = readHeader(input, issues, assemblyMode, serviceMode)

  if (!header || !assembly.ok || issues.length > 0) {
    return { ok: false, issues }
  }

  return {
    ok: true,
    payload: {
      type: header.type,
      projectName: header.projectName,
      ...requestedBy(header),
      attentionTo: header.attentionTo,
      currency: header.currency,
      exchangeRate: assemblyMode ? assembly.exchangeRate : header.exchangeRate,
      ...(serviceMode
        ? { validUntil: null, notes: null, lineQuote: header.lineQuote ?? undefined, assembly: null }
        : {
            deliveryTime: header.deliveryTime,
            validUntil: header.validUntil,
            notes: header.notes,
            includeVat: header.includeVat,
            vatRate: header.vatRate,
            items: header.items,
            assembly: assembly.input,
          }),
      version,
    },
  }
}

function readAssemblyFields(
  input: QuoteFormValues,
  issues: QuoteValidationIssue[],
): { ok: boolean; input: CreateQuotePayload['assembly'] | null; exchangeRate: string | null } {
  if (input.type !== 'assemblies') {
    return { ok: true, input: null, exchangeRate: null }
  }

  if (input.currency !== 'MXN' && input.currency !== 'USD') {
    return { ok: false, input: null, exchangeRate: null }
  }

  const assemblyIssues: AssemblyFieldIssue[] = []
  const parsed = readAssemblyInput(input.assembly, input.currency, assemblyIssues)
  issues.push(...assemblyIssues)

  if (!parsed) {
    return { ok: false, input: null, exchangeRate: null }
  }

  return { ok: true, input: parsed, exchangeRate: parsed.usdSellRate }
}
