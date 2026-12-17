import type { AssemblyCatalog } from '@/shared/i18n/types'

/** Cost labels name the capture currency instead of a fixed USD. */
export function captureCopy(copy: AssemblyCatalog, captureCurrency: string): AssemblyCatalog {
  if (captureCurrency === 'USD') return copy
  const next: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(copy)) {
    next[key] =
      typeof value === 'string'
        ? value.replaceAll('(USD)', `(${captureCurrency})`).replace(/^USD →/, `${captureCurrency} →`)
        : value
  }
  return next as unknown as AssemblyCatalog
}
