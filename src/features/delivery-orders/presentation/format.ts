import type { DeliveryActor, DeliveryAddress } from '@/features/delivery-orders/domain/delivery-order'
import { actorName, formatMoney as formatQuoteMoney, formatResult } from '@/features/quotes/presentation/format'
import { groupDecimal } from '@/features/quotes/domain/money'
import { compactQuantity } from '@/features/delivery-orders/domain/forms'

export {
  clientLabel,
  displayText,
  formatQuoteDate as formatDeliveryDate,
  formatQuoteDateTime as formatDeliveryDateTime,
} from '@/features/quotes/presentation/format'

/** Pieces: whole numbers, no decimals (5.0000 → 5). */
export function formatQuantity(value: string | null | undefined, empty = '—'): string {
  if (!value?.trim()) return empty
  return groupDecimal(compactQuantity(value))
}

/** Unit price for display: exactly 2 decimals. The stored value is not changed. */
export function formatUnitPrice(value: string | null | undefined, empty = '—'): string {
  return formatResult(value, empty)
}

/** Totals always use 2 decimals. */
export function formatMoney(amount: string | null | undefined, currency: string, empty = '—'): string {
  return formatQuoteMoney(amount, currency, empty)
}

export function formatAddress(address: DeliveryAddress, empty = '—'): string {
  const parts = [address.street, address.colonia, address.postalCode, address.city, address.state, address.country].filter(
    (part): part is string => Boolean(part?.trim()),
  )

  return parts.length > 0 ? parts.join(', ') : empty
}

export function formatCertificateDate(iso: string, locale: 'es' | 'en'): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (!match) return iso
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  if (locale === 'es') {
    const monthName = new Intl.DateTimeFormat('es-MX', { month: 'long', timeZone: 'UTC' }).format(date)
    return `${day} de ${monthName} de ${year}`
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

export function senderLabel(actor: DeliveryActor | null, empty: string): string {
  return actorName(actor) ?? empty
}
