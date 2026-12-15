import { useEffect, useRef, useState } from 'react'
import { compactQuantity } from '@/features/delivery-orders/domain/forms'
import { formatEntryDecimal } from '@/features/quotes/domain/money'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { StatusBanner } from '@/features/clients/presentation/components/status-banner'
import { useClientRepository } from '@/features/clients/presentation/use-client-repository'
import type { DeliveryOrderDetail } from '@/features/delivery-orders/domain/delivery-order'
import {
  emptyManualOrder,
  orderLinesToEdit,
  validateEditedLines,
  validateManualOrder,
  type ManualOrderForm,
  type OrderLineEdit,
} from '@/features/delivery-orders/domain/forms'
import { mapDeliveryOrderError } from '@/features/delivery-orders/domain/map-delivery-order-error'
import { orderToHeaderForm, validateOrderPatch } from '@/features/delivery-orders/domain/validation'
import { OrderForm } from '@/features/delivery-orders/presentation/components/order-form'
import { DeliveryOrdersPage } from '@/features/delivery-orders/presentation/delivery-orders-page'
import {
  deliveryOrderBannerMessage,
  focusFirstDeliveryField,
  formIssuesToFieldErrors,
  mappedToFieldErrors,
  orderPatchFieldErrors,
} from '@/features/delivery-orders/presentation/messages'
import { useDeliveryOrderRepository } from '@/features/delivery-orders/presentation/use-delivery-order-repository'
import type { PickedClient } from '@/features/quotes/presentation/components/client-picker'
import { appDeliveryOrderPath, paths } from '@/shared/constants/paths'
import { useI18n } from '@/shared/i18n'
import { AppTextStyles } from '@/shared/theme'
import { Button } from '@/shared/ui/button'
import { cn } from '@/shared/utils/cn'

export function DeliveryOrderFormPage({ mode }: { mode: 'create' | 'edit' }) {
  const { t } = useI18n()
  const copy = t.deliveryOrders.manual
  const navigate = useNavigate()
  const params = useParams()
  const [searchParams] = useSearchParams()
  const orderId = params.orderId ?? ''
  const repository = useDeliveryOrderRepository()
  const clients = useClientRepository()
  const [values, setValues] = useState<ManualOrderForm>(() => emptyManualOrder(searchParams.get('clientId') ?? ''))
  const [lines, setLines] = useState<OrderLineEdit[] | null>(mode === 'edit' ? [] : null)
  const [order, setOrder] = useState<DeliveryOrderDetail | null>(null)
  const [client, setClient] = useState<PickedClient | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [banner, setBanner] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>(mode === 'edit' ? 'loading' : 'ready')
  /** Last number we prefilled; replaced only while the user has not typed another. */
  const suggestedNumber = useRef('')

  useEffect(() => {
    const clientId = values.clientId
    if (mode !== 'create' || !clientId) return
    const controller = new AbortController()
    void repository
      .nextOrderNumber(clientId, { signal: controller.signal })
      .then((next) => {
        if (controller.signal.aborted) return
        setValues((current) => {
          if (current.clientId !== clientId) return current
          if (current.orderNumber !== '' && current.orderNumber !== suggestedNumber.current) return current
          suggestedNumber.current = next
          return { ...current, orderNumber: next }
        })
      })
      .catch(() => undefined)
    return () => controller.abort()
  }, [mode, repository, values.clientId])

  useEffect(() => {
    if (mode !== 'edit' || !orderId) return
    const controller = new AbortController()
    void repository
      .get(orderId, { signal: controller.signal })
      .then((next) => {
        if (controller.signal.aborted) return
        const header = orderToHeaderForm(next)
        setOrder(next)
        setValues({
          clientId: next.clientId,
          orderNumber: next.orderNumber,
          certificatePrefix: header.certificatePrefix,
          description: next.lines[0]?.description ?? '',
          quantity: compactQuantity(next.lines[0]?.quantityOrdered ?? ''),
          unitPrice: next.lines[0] ? formatEntryDecimal(next.lines[0].unitPrice) : '',
          productAlias: next.lines[0]?.productAlias ?? '',
          startDate: header.startDate,
          dueDate: header.dueDate,
          requestedByName: header.requestedByName,
          requestedByEmail: header.requestedByEmail,
          currency: next.currency,
          priority: header.priority,
          country: header.country,
          state: header.state,
          city: header.city,
          street: header.street,
          postalCode: header.postalCode,
          colonia: header.colonia,
          clientPoNumber: header.clientPoNumber,
        })
        setLines(orderLinesToEdit(next))
        setClient({
          id: next.client.id,
          legalName: next.client.legalName,
          tradeName: next.client.tradeName,
          rfc: next.client.rfc,
          currency: next.currency,
        })
        setLoadState('ready')
      })
      .catch((error: unknown) => {
        const mapped = mapDeliveryOrderError(error)
        if (mapped.aborted) return
        setBanner(deliveryOrderBannerMessage(t.deliveryOrders, mapped))
        setLoadState('error')
      })
    return () => controller.abort()
  }, [mode, orderId, repository, t.deliveryOrders])

  useEffect(() => {
    const clientId = values.clientId
    if (!clientId || !clients || client) return
    const controller = new AbortController()
    void clients.get(clientId, { signal: controller.signal }).then((next) => {
      if (controller.signal.aborted) return
      setClient({
        id: next.id,
        legalName: next.legalName,
        tradeName: next.tradeName,
        rfc: next.rfc,
        currency: next.currency,
      })
      setValues((current) => ({
        ...current,
        currency: current.currency || next.currency,
        certificatePrefix: current.certificatePrefix || next.quotePrefix,
      }))
    })
    return () => controller.abort()
  }, [client, clients, values.clientId])

  async function submit() {
    setBanner(null)
    if (mode === 'create') {
      const parsed = validateManualOrder(values)
      if (!parsed.ok) {
        const errors = formIssuesToFieldErrors(t.deliveryOrders.formErrors, parsed.issues)
        setFieldErrors(errors)
        focusFirstDeliveryField(errors)
        return
      }
      setSubmitting(true)
      try {
        const created = await repository.create(parsed.payload)
        navigate(appDeliveryOrderPath(created.id), { state: { notice: 'updated' } })
      } catch (error) {
        const mapped = mapDeliveryOrderError(error)
        const errors = mappedToFieldErrors(t.deliveryOrders, mapped)
        setFieldErrors(errors)
        setBanner(deliveryOrderBannerMessage(t.deliveryOrders, mapped))
        focusFirstDeliveryField(errors)
      } finally {
        setSubmitting(false)
      }
      return
    }

    if (!order || !lines) return
    const header = validateOrderPatch(
      {
        clientPoNumber: values.clientPoNumber,
        startDate: values.startDate,
        dueDate: values.dueDate,
        priority: values.priority,
        country: values.country,
        state: values.state,
        city: values.city,
        street: values.street,
        postalCode: values.postalCode,
        colonia: values.colonia,
        requestedByName: values.requestedByName,
        requestedByEmail: values.requestedByEmail,
        notes: order.notes ?? '',
        certificatePrefix: values.certificatePrefix,
      },
      order,
    )
    const edited = validateEditedLines(order, lines)
    const errors = {
      ...(header.ok ? {} : orderPatchFieldErrors(t.deliveryOrders.validation, header.issues)),
      ...(edited.ok ? {} : formIssuesToFieldErrors(t.deliveryOrders.formErrors, edited.issues)),
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      focusFirstDeliveryField(errors)
      return
    }
    const payload = header.ok ? header.payload : { version: order.version }
    if (edited.ok && edited.lines.length > 0) payload.lines = edited.lines
    const changed = header.ok || (edited.ok && edited.lines.length > 0)
    if (!changed) {
      setBanner(t.deliveryOrders.edit.noChanges)
      return
    }
    setSubmitting(true)
    try {
      const next = await repository.update(order.id, payload)
      navigate(appDeliveryOrderPath(next.id), { state: { notice: 'updated' } })
    } catch (error) {
      const mapped = mapDeliveryOrderError(error)
      const nextErrors = mappedToFieldErrors(t.deliveryOrders, mapped)
      setFieldErrors(nextErrors)
      setBanner(deliveryOrderBannerMessage(t.deliveryOrders, mapped))
      focusFirstDeliveryField(nextErrors)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <DeliveryOrdersPage>
      <Link to={mode === 'edit' && orderId ? appDeliveryOrderPath(orderId) : paths.appDeliveryOrders} className={cn(AppTextStyles.link, 'inline-flex')}>
        {t.deliveryOrders.detail.backToList}
      </Link>
      <h1 className={cn(AppTextStyles.h2, 'mt-4')}>{mode === 'edit' ? copy.editTitle : copy.title}</h1>
      {loadState === 'loading' ? <p className={cn(AppTextStyles.bodySm, 'mt-8')}>{t.deliveryOrders.detail.loading}</p> : null}
      {loadState === 'error' ? (
        <div className="mt-8 max-w-xl">
          <StatusBanner>{banner}</StatusBanner>
        </div>
      ) : null}
      {loadState === 'ready' ? (
        <div className="mt-6">
          <OrderForm
            mode={mode}
            values={values}
            lines={lines}
            client={client}
            fieldErrors={fieldErrors}
            banner={banner}
            submitting={submitting}
            onChange={(patch) => setValues((current) => ({ ...current, ...patch }))}
            onLines={setLines}
            onClient={(next) => {
              setClient(next)
              setValues((current) => ({
                ...current,
                clientId: next.id,
                currency: current.currency || next.currency,
              }))
              void clients?.get(next.id).then((detail) => {
                setValues((current) => ({
                  ...current,
                  clientId: next.id,
                  currency: current.currency || detail.currency,
                  certificatePrefix: current.certificatePrefix || detail.quotePrefix,
                }))
              })
            }}
            onClearClient={() => {
              setClient(null)
              setValues((current) => ({ ...current, clientId: '' }))
            }}
            onSubmit={() => {
              void submit()
            }}
            onCancel={() => navigate(mode === 'edit' && orderId ? appDeliveryOrderPath(orderId) : paths.appDeliveryOrders)}
          />
        </div>
      ) : null}
      {loadState === 'error' ? (
        <Button type="button" className="mt-4" variant="secondary" onClick={() => navigate(paths.appDeliveryOrders)}>
          {copy.cancel}
        </Button>
      ) : null}
    </DeliveryOrdersPage>
  )
}
