import type { QuoteValidationMessageKey } from '@/features/quotes/domain/validation'
import { canonicalizeDecimal, normalizeDecimalInput, parseScaled, type DecimalIssueCode } from '@/features/quotes/domain/money'
import type { PreviewRow } from '@/features/quotes/domain/preview'

export interface PreviewRowIssue {
  path: string
  key: QuoteValidationMessageKey
}

function decimalKey(code: DecimalIssueCode): QuoteValidationMessageKey {
  if (code === 'TOO_MANY_DECIMALS') return 'maxDecimals4'
  if (code === 'TOO_MANY_DIGITS') return 'tooManyDigits'
  return 'invalidDecimal'
}

/** Editable preview rows. Description is required. Quantity is greater than 0. Price allows up to 4 decimals. */
export function previewRowIssues(rows: readonly PreviewRow[]): PreviewRowIssue[] {
  const issues: PreviewRowIssue[] = []
  rows.forEach((row, index) => {
    const base = `rows.${index}`
    const description = row.description.trim()
    if (!description) issues.push({ path: `${base}.description`, key: 'required' })
    else if (description.length > 4000) issues.push({ path: `${base}.description`, key: 'assemblyText' })

    const quantity = canonicalizeDecimal(normalizeDecimalInput(row.quantity), 4, 14)
    if (!row.quantity.trim()) issues.push({ path: `${base}.quantity`, key: 'positive' })
    else if (!quantity.ok) issues.push({ path: `${base}.quantity`, key: decimalKey(quantity.code) })
    else if (parseScaled(quantity.value, 4) <= 0n) issues.push({ path: `${base}.quantity`, key: 'positive' })

    const price = canonicalizeDecimal(normalizeDecimalInput(row.unitPrice), 4, 14)
    if (!row.unitPrice.trim()) issues.push({ path: `${base}.unitPrice`, key: 'invalidDecimal' })
    else if (!price.ok) issues.push({ path: `${base}.unitPrice`, key: decimalKey(price.code) })
  })
  return issues
}
