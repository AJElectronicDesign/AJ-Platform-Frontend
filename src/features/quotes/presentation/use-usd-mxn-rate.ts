import { useEffect, useState } from 'react'
import { roundQuotedRate } from '@/features/quotes/domain/money'
import { useQuoteRepository } from '@/features/quotes/presentation/use-quote-repository'

export type UsdMxnLoader = (options: { signal: AbortSignal }) => Promise<{ rate: string }>

/**
 * Daily USD→MXN rate from the same endpoint quotes use, rounded the same way
 * (2 decimals). Null while loading or when it is not available.
 */
export function useUsdMxnRate(loader?: UsdMxnLoader): string | null {
  const repository = useQuoteRepository()
  const [load] = useState<UsdMxnLoader>(() => loader ?? ((options) => repository.usdMxn(options)))
  const [rate, setRate] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    load({ signal: controller.signal })
      .then((next) => {
        if (controller.signal.aborted) return
        const rounded = roundQuotedRate(next.rate)
        setRate(Number(rounded) > 0 ? rounded : null)
      })
      .catch(() => {
        if (!controller.signal.aborted) setRate(null)
      })
    return () => controller.abort()
  }, [load])

  return rate
}
