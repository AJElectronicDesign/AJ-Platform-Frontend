import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { DeliveryCertificate } from '@/features/delivery-orders/domain/delivery-order'
import { mapDeliveryOrderError } from '@/features/delivery-orders/domain/map-delivery-order-error'
import { documentFromCertificate } from '@/features/delivery-orders/presentation/pdf/certificate-document'
import { buildCertificatePdf } from '@/features/delivery-orders/presentation/pdf/certificate-pdf'
import { CertificateSheet } from '@/features/delivery-orders/presentation/pdf/certificate-sheet'
import { deliveryOrderBannerMessage } from '@/features/delivery-orders/presentation/messages'
import { DeliveryOrdersPage } from '@/features/delivery-orders/presentation/delivery-orders-page'
import { useDeliveryOrderRepository } from '@/features/delivery-orders/presentation/use-delivery-order-repository'
import { downloadPdf } from '@/features/quotes/presentation/pdf/quote-pdf'
import { appDeliveryOrderPath } from '@/shared/constants/paths'
import { useI18n, type Locale } from '@/shared/i18n'
import { AppTextStyles } from '@/shared/theme'
import { Button } from '@/shared/ui/button'
import { cn } from '@/shared/utils/cn'

export function CertificatePreviewPage() {
  const { t, locale } = useI18n()
  const params = useParams()
  const orderId = params.orderId ?? ''
  const certificateId = params.certificateId ?? params.deliveryId ?? ''
  const repository = useDeliveryOrderRepository()
  const [certificate, setCertificate] = useState<DeliveryCertificate | null>(null)
  const [documentLocale, setDocumentLocale] = useState<Locale>(locale === 'en' ? 'en' : 'es')
  const [banner, setBanner] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    void repository
      .getCertificate(orderId, certificateId, { signal: controller.signal })
      .then((next) => {
        if (!controller.signal.aborted) setCertificate(next)
      })
      .catch((error: unknown) => {
        const mapped = mapDeliveryOrderError(error)
        if (!mapped.aborted) setBanner(deliveryOrderBannerMessage(t.deliveryOrders, mapped))
      })
    return () => controller.abort()
  }, [certificateId, orderId, repository, t.deliveryOrders])

  useEffect(() => {
    setDocumentLocale(locale === 'en' ? 'en' : 'es')
  }, [locale])

  const document = certificate ? documentFromCertificate(certificate, documentLocale) : null

  async function download(language: Locale) {
    if (!certificate) return
    setBusy(true)
    try {
      const next = documentFromCertificate(certificate, language)
      const bytes = await buildCertificatePdf(next)
      downloadPdf(bytes, `${certificate.folio}-${language}.pdf`)
    } catch {
      setBanner(t.deliveryOrders.errors.unknown)
    } finally {
      setBusy(false)
    }
  }

  return (
    <DeliveryOrdersPage>
      <div className="mx-auto max-w-[220mm]">
        <Link to={appDeliveryOrderPath(orderId)} className={AppTextStyles.link}>
          {t.deliveryOrders.certificateForm.back}
        </Link>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <h1 className={AppTextStyles.h2}>{t.deliveryOrders.detail.preview}</h1>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" className="assembly-card-button" disabled={!certificate} onClick={() => setDocumentLocale('es')}>
              Español
            </Button>
            <Button type="button" variant="secondary" className="assembly-card-button" disabled={!certificate} onClick={() => setDocumentLocale('en')}>
              English
            </Button>
            <Button type="button" disabled={!certificate || busy} onClick={() => void download(documentLocale)}>
              PDF
            </Button>
          </div>
        </div>
        {banner ? <p className={cn(AppTextStyles.bodySm, 'mt-4')}>{banner}</p> : null}
        {document ? (
          <div className="mt-6 overflow-x-auto">
            <CertificateSheet document={document} />
          </div>
        ) : (
          <p className={cn(AppTextStyles.bodySm, 'mt-8')}>{t.deliveryOrders.certificate.loading}</p>
        )}
      </div>
    </DeliveryOrdersPage>
  )
}
