import type { DeliveryActor, DeliveryAddress } from '@/features/delivery-orders/domain/delivery-order'
import { groupDecimal } from '@/features/quotes/domain/money'
import { actorName } from '@/features/quotes/presentation/format'

export {
  clientLabel,
  displayText,
  formatQuoteDate as formatDeliveryDate,
  formatQuoteDateTime as formatDeliveryDateTime,
} from '@/features/quotes/presentation/format'

/** Delivery quantities keep every stored decimal. Quote screens use their own formatter. */
export function formatDecimal(value: string | null | undefined, empty = '—'): string {
  if (!value) return empty
  return groupDecimal(value)
}

export function formatMoney(amount: string | null | undefined, currency: string, empty = '—'): string {
  if (!amount) return empty
  return `${groupDecimal(amount)} ${currency}`
}

export function formatAddress(address: DeliveryAddress, empty = '—'): string {
  const parts = [address.street, address.city, address.state, address.postalCode, address.country].filter(
    (part): part is string => Boolean(part?.trim()),
  )

  return parts.length > 0 ? parts.join(', ') : empty
}

export function senderLabel(actor: DeliveryActor | null, empty: string): string {
  return actorName(actor) ?? empty
}
