import { useEffect, useMemo, useState } from 'react'
import type { Currency } from '@/features/clients/domain/client'
import type { LineQuoteCalculation } from '@/features/quotes/domain/line-quote'
import { mapQuoteError } from '@/features/quotes/domain/map-quote-error'
import type { QuoteFormValues, QuoteType } from '@/features/quotes/domain/quote'
import { parseCreateQuote } from '@/features/quotes/domain/validation'
import { useQuoteRepository } from '@/features/quotes/presentation/use-quote-repository'
import { useI18n } from '@/shared/i18n'

export function useLineQuotePreview({
  enabled,
  type,
  currency,
  clientLegalName,
  values,
}: {
  enabled: boolean
  type: QuoteType | ''
  currency: Currency | ''
  clientLegalName: string
  values: QuoteFormValues
}): { calculation: LineQuoteCalculation | null } {
  const { locale } = useI18n()
  const repository = useQuoteRepository()
  const [calculation, setCalculation] = useState<LineQuoteCalculation | null>(null)

  const serialized = useMemo(() => {
    if (!enabled || (type !== 'services_material' && type !== 'projects')) return ''
    if (currency !== 'MXN' && currency !== 'USD') return ''
    const parsed = parseCreateQuote(values)
    if (!parsed.ok || !parsed.payload.lineQuote) return ''
    const legalName = clientLegalName.trim()
    return JSON.stringify({
      type,
      currency,
      locale: locale === 'en' ? 'en' : 'es',
      ...(legalName ? { clientLegalName: legalName } : {}),
      lineQuote: parsed.payload.lineQuote,
    })
  }, [clientLegalName, currency, enabled, locale, type, values])

  useEffect(() => {
    if (!serialized) {
      setCalculation(null)
      return
    }

    const controller = new AbortController()
    const timer = setTimeout(() => {
      void repository
        .calculateLineQuote(JSON.parse(serialized) as Parameters<typeof repository.calculateLineQuote>[0], {
          signal: controller.signal,
        })
        .then((next) => {
          if (!controller.signal.aborted) setCalculation(next)
        })
        .catch((caught: unknown) => {
          if (mapQuoteError(caught).aborted || controller.signal.aborted) return
          if (!controller.signal.aborted) setCalculation(null)
        })
    }, 400)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [repository, serialized])

  return { calculation }
}
