import { useEffect, useMemo, useState } from 'react'
import { readAssemblyInput } from '@/features/quotes/domain/assembly-input'
import type { AssemblyCalculation, AssemblyFormValues, AssemblyInput } from '@/features/quotes/domain/assembly'
import { withDigikeyInCalculation } from '@/features/quotes/domain/component-amounts'
import { applyIncludedSections } from '@/features/quotes/domain/included-sections'
import type { Currency } from '@/features/clients/domain/client'
import { mapQuoteError } from '@/features/quotes/domain/map-quote-error'
import { quoteBannerMessage } from '@/features/quotes/presentation/messages'
import { useQuoteRepository } from '@/features/quotes/presentation/use-quote-repository'
import { useI18n } from '@/shared/i18n'

export type AssemblyPreviewStatus = 'idle' | 'loading' | 'ready' | 'incomplete' | 'error'

export function useAssemblyPreview({
  enabled,
  currency,
  clientLegalName,
  assembly,
}: {
  enabled: boolean
  currency: Currency | ''
  clientLegalName: string
  assembly: AssemblyFormValues
}): { preview: AssemblyCalculation | null; status: AssemblyPreviewStatus; error: string | null } {
  const { t, locale } = useI18n()
  const repository = useQuoteRepository()
  const [preview, setPreview] = useState<AssemblyCalculation | null>(null)
  const [status, setStatus] = useState<AssemblyPreviewStatus>('idle')
  const [error, setError] = useState<string | null>(null)

  const serialized = useMemo(() => {
    if (!enabled || (currency !== 'MXN' && currency !== 'USD')) {
      return ''
    }

    const issues = readAssemblyInput(assembly, currency, [])

    if (!issues) {
      return ''
    }

    const legalName = clientLegalName.trim()

    return JSON.stringify({
      currency,
      locale,
      ...(legalName ? { clientLegalName: legalName } : {}),
      assembly: issues,
    })
  }, [assembly, clientLegalName, currency, enabled, locale])

  useEffect(() => {
    if (!serialized) {
      setPreview(null)
      setError(null)
      setStatus(enabled ? 'incomplete' : 'idle')
      return
    }

    const controller = new AbortController()
    const timer = setTimeout(() => {
      setStatus('loading')
      void repository
        .calculateAssembly(JSON.parse(serialized) as Parameters<typeof repository.calculateAssembly>[0], {
          signal: controller.signal,
        })
        .then((next) => {
          if (controller.signal.aborted) {
            return
          }

          const body = JSON.parse(serialized) as { currency: Currency; assembly: AssemblyInput }
          const priced = withDigikeyInCalculation(next, body.assembly, body.currency)
          setPreview(applyIncludedSections(priced, body.assembly))
          setError(null)
          setStatus('ready')
        })
        .catch((caught: unknown) => {
          const mapped = mapQuoteError(caught)

          if (mapped.aborted || controller.signal.aborted) {
            return
          }

          setError(quoteBannerMessage(t.quotes, mapped) ?? t.quotes.assembly.previewError)
          setStatus('error')
        })
    }, 400)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [enabled, repository, serialized, t.quotes])

  return { preview, status, error }
}
