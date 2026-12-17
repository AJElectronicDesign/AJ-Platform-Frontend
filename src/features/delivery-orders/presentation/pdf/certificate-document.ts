import type { CertificateIssuer, DeliveryCertificate } from '@/features/delivery-orders/domain/delivery-order'
import { priceCertificate } from '@/features/delivery-orders/domain/certificate-money'
import { compactQuantity, type CertificateFormValues } from '@/features/delivery-orders/domain/forms'
import { formatCertificateDate } from '@/features/delivery-orders/presentation/format'
import { groupDecimal } from '@/features/quotes/domain/money'
import { addressLines, formatSignedAt, sheetMoney } from '@/features/quotes/presentation/pdf/sheet-model'
import { getCatalog, type Locale } from '@/shared/i18n'
import type { DeliveryOrdersCatalog } from '@/shared/i18n/types'

/** Fallback only for responses without issuer. The API sends the company data. */
export const CERTIFICATE_ISSUER = {
  address: 'Enrique Díaz de León 157, Miguel de la Madrid, Zapopan, Jalisco',
  phone: '33 27 33 09 62',
  email: 'contact@aj-electronic-design.com',
} as const

export interface CertificateDocumentLine {
  position: number
  quantity: string
  description: string
  unitPrice: string
  amount: string
}

export interface CertificateDocument {
  locale: 'es' | 'en'
  copy: DeliveryOrdersCatalog['document']
  folio: string
  dateLabel: string
  companyName: string
  orderedBy: string
  purchaseOrder: string
  deliverTo: string
  lines: CertificateDocumentLine[]
  subtotal: string
  vatAmount: string
  total: string
  /** IVA incluido: prices already carry VAT, so the closing shows only Total. */
  onlyTotal: boolean
  currency: string
  notes: string
  signedByName: string
  signedByEmail: string
  signedAtLabel: string
  relatedDeliveries: string
  addressLines: string[]
  phone: string
  email: string
  /** "Cualquier duda o aclaración…" with the office phone. */
  contactLine: string
}

export function buildCertificateDocument(input: {
  locale: Locale
  folio: string
  deliveryDate: string
  companyName: string
  orderedBy: string
  purchaseOrder: string
  deliverTo: string
  notes: string
  relatedDeliveries: string
  currency: string
  includeVat: boolean
  vatRate: string
  vatIncluded?: boolean
  issuer?: CertificateIssuer | null
  lines: readonly { description: string; quantity: string; unitPrice: string }[]
  subtotal?: string | null
  vatAmount?: string | null
  total?: string | null
  signedByName: string
  signedByEmail: string
  signedAt: string | null
}): CertificateDocument {
  const locale = input.locale === 'en' ? 'en' : 'es'
  const priced = priceCertificate(input.lines, input.includeVat, input.vatRate, input.vatIncluded ?? false)
  const issuer = input.issuer ?? CERTIFICATE_ISSUER
  const copy = getCatalog(locale).deliveryOrders.document
  return {
    locale,
    copy,
    folio: input.folio,
    dateLabel: formatCertificateDate(input.deliveryDate, locale),
    companyName: input.companyName,
    orderedBy: input.orderedBy,
    purchaseOrder: input.purchaseOrder,
    deliverTo: input.deliverTo,
    lines: input.lines.map((line, index) => ({
      position: index + 1,
      quantity: shownQuantity(line.quantity),
      description: line.description,
      unitPrice: sheetMoney(line.unitPrice),
      amount: sheetMoney(priced.lineTotals[index] ?? '0'),
    })),
    subtotal: sheetMoney(input.subtotal ?? priced.subtotal ?? '0'),
    vatAmount: sheetMoney(input.vatAmount ?? priced.vatAmount ?? '0'),
    total: sheetMoney(input.total ?? priced.total ?? '0'),
    onlyTotal: input.vatIncluded ?? false,
    currency: input.currency,
    notes: input.notes,
    signedByName: input.signedByName,
    signedByEmail: input.signedByEmail,
    signedAtLabel: formatSignedAt(input.signedAt),
    relatedDeliveries: input.relatedDeliveries,
    addressLines: addressLines(issuer.address),
    phone: issuer.phone,
    email: issuer.email,
    contactLine: `${copy.contact} ${issuer.phone}`,
  }
}

export function documentFromCertificate(
  certificate: DeliveryCertificate,
  locale: Locale,
  signer?: { name: string; email: string; signedAt: string | null },
): CertificateDocument {
  const validated = certificate.validatedBy
  return buildCertificateDocument({
    locale,
    folio: certificate.folio,
    deliveryDate: certificate.deliveryDate,
    companyName: certificate.companyName ?? '',
    orderedBy: certificate.orderedBy ?? '',
    purchaseOrder: certificate.purchaseOrder ?? '',
    deliverTo: certificate.deliveryAddressText ?? '',
    notes: certificate.notes ?? '',
    relatedDeliveries: certificate.relatedDeliveries ?? '',
    currency: certificate.currency,
    includeVat: certificate.includeVat,
    vatRate: certificate.vatRate,
    vatIncluded: certificate.vatIncluded,
    issuer: certificate.issuer,
    lines: certificate.lines,
    subtotal: certificate.subtotal,
    vatAmount: certificate.vatAmount,
    total: certificate.total,
    signedByName: signer?.name ?? validated?.name ?? certificate.sender?.name ?? '',
    signedByEmail: signer?.email ?? validated?.email ?? '',
    signedAt: signer?.signedAt ?? validated?.signedAt ?? certificate.updatedAt,
  })
}

export function documentFromForm(
  form: CertificateFormValues,
  locale: Locale,
  pricing: { currency: string; includeVat: boolean; vatRate: string; vatIncluded?: boolean },
  signer: { name: string; email: string },
  issuer?: CertificateIssuer | null,
): CertificateDocument {
  return buildCertificateDocument({
    locale,
    folio: form.folio,
    deliveryDate: form.deliveryDate,
    companyName: form.companyName,
    orderedBy: form.orderedBy,
    purchaseOrder: form.purchaseOrder,
    deliverTo: form.deliveryAddressText,
    notes: form.notes,
    relatedDeliveries: form.relatedDeliveries,
    currency: pricing.currency,
    includeVat: pricing.includeVat,
    vatRate: pricing.vatRate,
    vatIncluded: pricing.vatIncluded ?? false,
    issuer: issuer ?? null,
    lines: form.lines,
    signedByName: signer.name,
    signedByEmail: signer.email,
    signedAt: new Date().toISOString(),
  })
}

/** Pieces as typed: 23.0000 → 23. */
function shownQuantity(value: string): string {
  return groupDecimal(compactQuantity(value))
}
