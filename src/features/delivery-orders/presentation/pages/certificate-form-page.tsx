import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AreaField, TextField } from '@/features/clients/presentation/components/form-field'
import { StatusBanner } from '@/features/clients/presentation/components/status-banner'
import { priceCertificate } from '@/features/delivery-orders/domain/certificate-money'
import type { DeliveryOrderDetail } from '@/features/delivery-orders/domain/delivery-order'
import {
  certificateProgressNote,
  certificateToForm,
  draftToForm,
  orderLineQuantity,
  subtractQuantity,
  validateCertificateForm,
  type CertificateFormValues,
  type CertificateLineForm,
} from '@/features/delivery-orders/domain/forms'
import { mapDeliveryOrderError } from '@/features/delivery-orders/domain/map-delivery-order-error'
import { formatMoney } from '@/features/delivery-orders/presentation/format'
import {
  deliveryFieldId,
  deliveryOrderBannerMessage,
  focusFirstDeliveryField,
  formIssuesToFieldErrors,
  mappedToFieldErrors,
} from '@/features/delivery-orders/presentation/messages'
import { DeliveryOrdersPage } from '@/features/delivery-orders/presentation/delivery-orders-page'
import { useDeliveryOrderRepository } from '@/features/delivery-orders/presentation/use-delivery-order-repository'
import { useAuth } from '@/features/auth/presentation/use-auth'
import { QuoteTotals } from '@/features/quotes/presentation/components/quote-totals'
import { vatRateToPercent } from '@/features/quotes/domain/money'
import { appDeliveryCertificatePreviewPath, appDeliveryOrderPath } from '@/shared/constants/paths'
import { useI18n } from '@/shared/i18n'
import { AppTextStyles } from '@/shared/theme'
import { MoneyLinesEditor } from '@/shared/ui/money-lines-editor'
import { cn } from '@/shared/utils/cn'

export function CertificateFormPage({ mode }: { mode: 'create' | 'edit' }) {
  const { t } = useI18n()
  const copy = t.deliveryOrders.certificateForm
  const navigate = useNavigate()
  const params = useParams()
  const orderId = params.orderId ?? ''
  const certificateId = params.certificateId ?? params.deliveryId ?? ''
  const repository = useDeliveryOrderRepository()
  const { user } = useAuth()
  const [order, setOrder] = useState<DeliveryOrderDetail | null>(null)
  const [values, setValues] = useState<CertificateFormValues | null>(null)
  const [version, setVersion] = useState<string | undefined>(undefined)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [banner, setBanner] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading')
  /** Pieces of this order delivered by other certificates. */
  const [deliveredBefore, setDeliveredBefore] = useState('0')
  /** The user typed the note; stop rewriting it from the quantities. */
  const [notesTouched, setNotesTouched] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    const orderRequest = repository.get(orderId, { signal: controller.signal })
    const formRequest =
      mode === 'create'
        ? repository.getCertificateDraft(orderId, { signal: controller.signal }).then((draft) => ({
            form: draftToForm(draft),
            version: undefined as string | undefined,
            own: '0',
          }))
        : repository.getCertificate(orderId, certificateId, { signal: controller.signal }).then((certificate) => ({
            form: certificateToForm(certificate),
            version: certificate.version,
            own: orderLineQuantity(certificate.lines),
          }))

    void Promise.all([orderRequest, formRequest])
      .then(([nextOrder, nextForm]) => {
        if (controller.signal.aborted) return
        const before = subtractQuantity(nextOrder.progress.delivered, nextForm.own)
        const auto = certificateProgressNote({
          ordered: nextOrder.progress.ordered,
          deliveredBefore: before,
          lines: nextForm.form.lines,
        })
        const touched = mode === 'edit' && nextForm.form.notes.trim() !== '' && nextForm.form.notes.trim() !== auto
        setOrder(nextOrder)
        setDeliveredBefore(before)
        setNotesTouched(touched)
        setValues(touched || auto == null ? nextForm.form : { ...nextForm.form, notes: auto })
        setVersion(nextForm.version)
        setLoadState('ready')
      })
      .catch((error: unknown) => {
        const mapped = mapDeliveryOrderError(error)
        if (mapped.aborted) return
        setBanner(deliveryOrderBannerMessage(t.deliveryOrders, mapped))
        setLoadState('error')
      })
    return () => controller.abort()
  }, [certificateId, mode, orderId, repository, t.deliveryOrders])

  const priced = order && values
    ? priceCertificate(values.lines, order.includeVat, order.vatRate, order.vatIncluded)
    : null

  function withLines(current: CertificateFormValues, lines: CertificateLineForm[]): CertificateFormValues {
    if (notesTouched || !order) return { ...current, lines }
    const auto = certificateProgressNote({ ordered: order.progress.ordered, deliveredBefore, lines })
    return { ...current, lines, notes: auto ?? current.notes }
  }

  async function submit() {
    if (!values || !order) return
    const parsed = validateCertificateForm(values, version)
    if (!parsed.ok) {
      const errors = formIssuesToFieldErrors(t.deliveryOrders.formErrors, parsed.issues)
      setFieldErrors(errors)
      setBanner(null)
      focusFirstDeliveryField(errors)
      return
    }
    setSubmitting(true)
    setBanner(null)
    try {
      const saved =
        mode === 'create'
          ? await repository.createCertificate(order.id, parsed.payload)
          : await repository.updateCertificate(order.id, certificateId, parsed.payload)
      navigate(appDeliveryCertificatePreviewPath(order.id, saved.id))
    } catch (error) {
      const mapped = mapDeliveryOrderError(error)
      const errors = mappedToFieldErrors(t.deliveryOrders, mapped)
      setFieldErrors(errors)
      setBanner(deliveryOrderBannerMessage(t.deliveryOrders, mapped))
      focusFirstDeliveryField(errors)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <DeliveryOrdersPage>
      <Link to={appDeliveryOrderPath(orderId)} className={cn(AppTextStyles.link, 'inline-flex')}>
        {copy.back}
      </Link>
      <h1 className={cn(AppTextStyles.h2, 'mt-4')}>{mode === 'edit' ? copy.editTitle : copy.title}</h1>
      {loadState === 'loading' || !values || !order || !priced ? (
        <p className={cn(AppTextStyles.bodySm, 'mt-8')}>{loadState === 'error' ? banner : t.deliveryOrders.certificate.loading}</p>
      ) : (
        <form
          className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]"
          onSubmit={(event) => {
            event.preventDefault()
            void submit()
          }}
          noValidate
        >
          <div className="space-y-6">
            {banner ? <StatusBanner>{banner}</StatusBanner> : null}
            <section className="rounded-3xl border border-border bg-white p-5 shadow-sm sm:p-6">
              <div className="assembly-fields">
                <TextField id={deliveryFieldId('deliveryDate')} label={copy.date} type="date" value={values.deliveryDate} disabled={submitting} error={fieldErrors.deliveryDate} onChange={(event) => setValues({ ...values, deliveryDate: event.target.value })} />
                <TextField id={deliveryFieldId('folio')} label={copy.folio} value={values.folio} readOnly />
                <TextField id={deliveryFieldId('purchaseOrder')} label={copy.purchaseOrder} value={values.purchaseOrder} maxLength={80} disabled={submitting} error={fieldErrors.purchaseOrder} onChange={(event) => setValues({ ...values, purchaseOrder: event.target.value })} />
                <TextField id={deliveryFieldId('companyName')} label={copy.companyName} className="field-span-2" value={values.companyName} maxLength={300} disabled={submitting} error={fieldErrors.companyName} onChange={(event) => setValues({ ...values, companyName: event.target.value })} />
                <TextField id={deliveryFieldId('orderedBy')} label={copy.orderedBy} value={values.orderedBy} maxLength={200} disabled={submitting} error={fieldErrors.orderedBy} onChange={(event) => setValues({ ...values, orderedBy: event.target.value })} />
                <TextField id="certificate-validated-by" label={copy.validatedBy} className="field-span-2" value={user ? `${user.name} · ${user.email}` : ''} readOnly />
                <AreaField id={deliveryFieldId('deliveryAddressText')} label={copy.deliverTo} className="field-span-2" rows={3} value={values.deliveryAddressText} maxLength={600} disabled={submitting} error={fieldErrors.deliveryAddressText} onChange={(event) => setValues({ ...values, deliveryAddressText: event.target.value })} />
                <AreaField id={deliveryFieldId('notes')} label={copy.notes} rows={3} value={values.notes} maxLength={2000} disabled={submitting} error={fieldErrors.notes} onChange={(event) => {
                  setNotesTouched(event.target.value.trim() !== '')
                  setValues({ ...values, notes: event.target.value })
                }} />
                <AreaField id={deliveryFieldId('relatedDeliveries')} label={copy.related} rows={4} value={values.relatedDeliveries} maxLength={2000} disabled={submitting} error={fieldErrors.relatedDeliveries} onChange={(event) => setValues({ ...values, relatedDeliveries: event.target.value })} />
              </div>
            </section>
            <MoneyLinesEditor
              variant="certificate"
              items={values.lines}
              currency={order.currency}
              lineTotals={priced.lineTotals.map((amount) => formatMoney(amount, order.currency, t.deliveryOrders.detail.none))}
              errors={{ ...fieldErrors, items: fieldErrors.lines ?? fieldErrors.items }}
              disabled={submitting}
              title={copy.products}
              emptyLabel={copy.empty}
              addLabel={copy.addItem}
              maxItems={50}
              fieldId={deliveryFieldId}
              wholeQuantity
              iconActions
              labels={{
                item: copy.item,
                description: copy.description,
                quantity: copy.quantity,
                unitPrice: copy.unitPrice,
                lineTotal: copy.amount,
                moveUp: copy.moveUp,
                moveDown: copy.moveDown,
                remove: copy.removeItem,
              }}
              onChange={(lines) => {
                setValues(
                  withLines(
                    values,
                    lines.map((line) => ({
                      ...line,
                      orderItemId: values.lines.find((item) => item.key === line.key)?.orderItemId ?? null,
                    })),
                  ),
                )
              }}
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-10 items-center justify-center rounded-full bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
              >
                {submitting ? copy.saving : copy.save}
              </button>
              <button
                type="button"
                className="assembly-card-button inline-flex h-10 items-center justify-center rounded-full border border-border bg-white px-4 text-sm font-semibold"
                onClick={() => navigate(appDeliveryOrderPath(order.id))}
              >
                {copy.cancel}
              </button>
            </div>
          </div>
          <QuoteTotals
            title={t.deliveryOrders.detail.total}
            currency={order.currency}
            subtotal={priced.subtotal}
            vatAmount={priced.vatAmount}
            total={priced.total}
            includeVat={order.includeVat || order.vatIncluded}
            vatPercent={vatRateToPercent(order.vatRate)}
            onlyTotal={order.vatIncluded}
          />
        </form>
      )}
    </DeliveryOrdersPage>
  )
}
