import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import type { PricingProfile } from '@/features/clients/domain/pricing-profile'
import { mapClientError } from '@/features/clients/domain/map-client-error'
import { useClientRepository } from '@/features/clients/presentation/use-client-repository'
import type { Currency } from '@/features/clients/domain/client'
import {
  applyProfileFactors,
  applySellRate,
  paymentTermsFromDays,
  type AssemblyFormValues,
  type UsdMxnRate,
} from '@/features/quotes/domain/assembly'
import { roundQuotedRate } from '@/features/quotes/domain/money'
import { mapQuoteError } from '@/features/quotes/domain/map-quote-error'
import { useQuoteRepository } from '@/features/quotes/presentation/use-quote-repository'

export function useAssemblyResources({
  mode,
  enabled,
  clientId,
  paymentTermsDays,
  clientReady,
  currency,
  replaceAssembly,
  onAutomaticRate,
}: {
  mode: 'create' | 'edit'
  enabled: boolean
  clientId: string
  paymentTermsDays: number | null | undefined
  clientReady: boolean
  currency: Currency | ''
  replaceAssembly: (updater: (current: AssemblyFormValues) => AssemblyFormValues) => void
  onAutomaticRate?: (rate: UsdMxnRate, buyFollowsSell: boolean) => void
}): {
  profile: PricingProfile | null
  profileFailed: boolean
  rate: UsdMxnRate | null
  rateStatus: 'idle' | 'loading' | 'ready' | 'unavailable'
  buyFollowsSell: MutableRefObject<boolean>
  markFactorsTouched: () => void
  markTermsTouched: () => void
} {
  const clients = useClientRepository()
  const quotes = useQuoteRepository()
  const [profile, setProfile] = useState<PricingProfile | null>(null)
  const [profileFailed, setProfileFailed] = useState(false)
  const [rate, setRate] = useState<UsdMxnRate | null>(null)
  const [rateStatus, setRateStatus] = useState<'idle' | 'loading' | 'ready' | 'unavailable'>('idle')
  const buyFollowsSell = useRef(mode === 'create')
  const onRateRef = useRef(onAutomaticRate)
  onRateRef.current = onAutomaticRate
  const factorsTouched = useRef(mode === 'edit')
  const termsTouched = useRef(mode === 'edit')
  const appliedClient = useRef(mode === 'edit' ? clientId : '')
  const replaceRef = useRef(replaceAssembly)
  const currencyRef = useRef(currency)
  replaceRef.current = replaceAssembly
  currencyRef.current = currency

  useEffect(() => {
    if (!enabled || !clientId || !clients) {
      return
    }

    const controller = new AbortController()
    setProfileFailed(false)

    void clients
      .getPricingProfile(clientId, { signal: controller.signal })
      .then((next) => {
        if (!controller.signal.aborted) {
          setProfile(next)
        }
      })
      .catch((error: unknown) => {
        if (mapClientError(error).aborted || controller.signal.aborted) {
          return
        }

        setProfile(null)
        setProfileFailed(true)
      })

    return () => controller.abort()
  }, [clients, clientId, enabled])

  useEffect(() => {
    if (mode !== 'create' || !enabled || !clientReady || !profile || profile.clientId !== clientId) {
      return
    }

    if (appliedClient.current === clientId || factorsTouched.current) {
      return
    }

    appliedClient.current = clientId
    const terms = termsTouched.current ? null : paymentTermsFromDays(paymentTermsDays)
    replaceRef.current((current) =>
      applyProfileFactors(terms ? { ...current, paymentTerms: terms } : current, profile),
    )
  }, [clientId, clientReady, enabled, mode, paymentTermsDays, profile])

  useEffect(() => {
    if (mode !== 'create' || !enabled) {
      return
    }

    const controller = new AbortController()
    setRateStatus('loading')

    void quotes
      .usdMxn({ signal: controller.signal })
      .then((next) => {
        if (controller.signal.aborted) {
          return
        }

        setRate(next)
        setRateStatus('ready')
        onRateRef.current?.(next, buyFollowsSell.current)
        replaceRef.current((current) => {
          if (current.usdSellRate.trim()) {
            return current
          }

          if (currencyRef.current === 'USD') {
            return applySellRate(current, '1', 'manual', '', buyFollowsSell.current)
          }

          return applySellRate(current, roundQuotedRate(next.rate), 'frankfurter', next.date, buyFollowsSell.current)
        })
      })
      .catch((error: unknown) => {
        const mapped = mapQuoteError(error)

        if (mapped.aborted || controller.signal.aborted) {
          return
        }

        setRateStatus('unavailable')
      })

    return () => controller.abort()
  }, [enabled, mode, quotes])

  return {
    profile,
    profileFailed,
    rate,
    rateStatus,
    buyFollowsSell,
    markFactorsTouched: () => {
      factorsTouched.current = true
    },
    markTermsTouched: () => {
      termsTouched.current = true
    },
  }
}
