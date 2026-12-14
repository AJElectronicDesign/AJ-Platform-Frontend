import type { FormEvent } from 'react'
import { SelectField, TextField } from '@/features/clients/presentation/components/form-field'
import { StatusBanner } from '@/features/clients/presentation/components/status-banner'
import type { ManualOrderForm, OrderLineEdit } from '@/features/delivery-orders/domain/forms'
import { isCurrency, isPriority } from '@/features/delivery-orders/domain/forms'
import { deliveryFieldId } from '@/features/delivery-orders/presentation/messages'
import { ClientPicker, type PickedClient } from '@/features/quotes/presentation/components/client-picker'
import { useI18n } from '@/shared/i18n'
import { AppTextStyles } from '@/shared/theme'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'

export function OrderForm({
  mode,
  values,
  lines,
  client,
  fieldErrors,
  banner,
  submitting,
  onChange,
  onLines,
  onClient,
  onClearClient,
  onSubmit,
  onCancel,
}: {
  mode: 'create' | 'edit'
  values: ManualOrderForm
  lines: OrderLineEdit[] | null
  client: PickedClient | null
  fieldErrors: Record<string, string>
  banner: string | null
  submitting: boolean
  onChange: (patch: Partial<ManualOrderForm>) => void
  onLines: (lines: OrderLineEdit[]) => void
  onClient: (client: PickedClient) => void
  onClearClient: () => void
  onSubmit: () => void
  onCancel: () => void
}) {
  const { t } = useI18n()
  const copy = t.deliveryOrders.manual
  const locked = mode === 'edit'

  function submit(event: FormEvent) {
    event.preventDefault()
    onSubmit()
  }

  return (
    <form className="space-y-6" onSubmit={submit} noValidate>
      {banner ? <StatusBanner>{banner}</StatusBanner> : null}
      <section className="rounded-3xl border border-border bg-white p-5 shadow-sm sm:p-6">
        <ClientPicker
          id={deliveryFieldId('clientId')}
          selected={client}
          locked={locked}
          error={fieldErrors.clientId}
          hint=""
          actionLabel={t.deliveryOrders.list.clearClient}
          onSelect={onClient}
          onClear={locked ? undefined : onClearClient}
        />
      </section>
      <section className="rounded-3xl border border-border bg-white p-5 shadow-sm sm:p-6">
        <h2 className={AppTextStyles.h3}>{copy.title}</h2>
        <div className="assembly-fields mt-5">
          <TextField
            id={deliveryFieldId('orderNumber')}
            label={copy.orderNumber}
            value={values.orderNumber}
            maxLength={32}
            readOnly={locked}
            disabled={submitting}
            error={fieldErrors.orderNumber}
            onChange={(event) => onChange({ orderNumber: event.target.value })}
          />
          <TextField
            id={deliveryFieldId('certificatePrefix')}
            label={copy.prefix}
            value={values.certificatePrefix}
            maxLength={12}
            disabled={submitting}
            error={fieldErrors.certificatePrefix}
            onChange={(event) => onChange({ certificatePrefix: event.target.value.toUpperCase() })}
          />
          <TextField
            id={deliveryFieldId('clientPoNumber')}
            label={copy.purchaseOrder}
            value={values.clientPoNumber}
            maxLength={80}
            disabled={submitting}
            error={fieldErrors.clientPoNumber}
            onChange={(event) => onChange({ clientPoNumber: event.target.value })}
          />
          {mode === 'create' ? (
            <>
              <TextField
                id={deliveryFieldId('description')}
                label={copy.description}
                className="field-span-2"
                value={values.description}
                maxLength={500}
                disabled={submitting}
                error={fieldErrors.description}
                onChange={(event) => onChange({ description: event.target.value })}
              />
              <TextField
                id={deliveryFieldId('quantity')}
                label={copy.quantity}
                inputMode="decimal"
                value={values.quantity}
                disabled={submitting}
                error={fieldErrors.quantity}
                onChange={(event) => onChange({ quantity: event.target.value })}
              />
              <TextField
                id={deliveryFieldId('unitPrice')}
                label={copy.unitPrice}
                inputMode="decimal"
                value={values.unitPrice}
                disabled={submitting}
                error={fieldErrors.unitPrice}
                onChange={(event) => onChange({ unitPrice: event.target.value })}
              />
              <TextField
                id={deliveryFieldId('productAlias')}
                label={copy.productAlias}
                value={values.productAlias}
                maxLength={120}
                disabled={submitting}
                error={fieldErrors.productAlias}
                onChange={(event) => onChange({ productAlias: event.target.value })}
              />
            </>
          ) : null}
          <TextField
            id={deliveryFieldId('startDate')}
            label={copy.startDate}
            type="date"
            value={values.startDate}
            disabled={submitting}
            error={fieldErrors.startDate}
            onChange={(event) => onChange({ startDate: event.target.value })}
          />
          <TextField
            id={deliveryFieldId('dueDate')}
            label={copy.endDate}
            type="date"
            value={values.dueDate}
            disabled={submitting}
            error={fieldErrors.dueDate}
            onChange={(event) => onChange({ dueDate: event.target.value })}
          />
          <TextField
            id={deliveryFieldId('requestedByName')}
            label={copy.requestedBy}
            value={values.requestedByName}
            maxLength={200}
            disabled={submitting}
            error={fieldErrors.requestedByName}
            onChange={(event) => onChange({ requestedByName: event.target.value })}
          />
          <TextField
            id={deliveryFieldId('requestedByEmail')}
            label={copy.email}
            type="email"
            value={values.requestedByEmail}
            maxLength={200}
            disabled={submitting}
            error={fieldErrors.requestedByEmail}
            onChange={(event) => onChange({ requestedByEmail: event.target.value })}
          />
          <SelectField
            id={deliveryFieldId('currency')}
            label={copy.currency}
            value={values.currency}
            disabled={submitting || locked}
            error={fieldErrors.currency}
            onChange={(event) => onChange({ currency: isCurrency(event.target.value) ? event.target.value : '' })}
          >
            <option value="">—</option>
            <option value="MXN">MXN</option>
            <option value="USD">USD</option>
          </SelectField>
          <SelectField
            id={deliveryFieldId('priority')}
            label={copy.priority}
            value={values.priority}
            disabled={submitting}
            error={fieldErrors.priority}
            onChange={(event) => {
              if (isPriority(event.target.value)) onChange({ priority: event.target.value })
            }}
          >
            <option value="high">{t.deliveryOrders.priority.high}</option>
            <option value="medium">{t.deliveryOrders.priority.medium}</option>
            <option value="low">{t.deliveryOrders.priority.low}</option>
          </SelectField>
          <TextField
            id={deliveryFieldId('address.country')}
            label={copy.country}
            value={values.country}
            maxLength={2}
            disabled={submitting}
            error={fieldErrors['address.country']}
            onChange={(event) => onChange({ country: event.target.value.toUpperCase() })}
          />
          <TextField
            id={deliveryFieldId('address.state')}
            label={copy.state}
            value={values.state}
            maxLength={120}
            disabled={submitting}
            error={fieldErrors['address.state']}
            onChange={(event) => onChange({ state: event.target.value })}
          />
          <TextField
            id={deliveryFieldId('address.city')}
            label={copy.city}
            value={values.city}
            maxLength={120}
            disabled={submitting}
            error={fieldErrors['address.city']}
            onChange={(event) => onChange({ city: event.target.value })}
          />
          <TextField
            id={deliveryFieldId('address.street')}
            label={copy.street}
            className="field-span-2"
            value={values.street}
            maxLength={500}
            disabled={submitting}
            error={fieldErrors['address.street']}
            onChange={(event) => onChange({ street: event.target.value })}
          />
          <TextField
            id={deliveryFieldId('address.postalCode')}
            label={copy.postalCode}
            value={values.postalCode}
            maxLength={10}
            disabled={submitting}
            error={fieldErrors['address.postalCode']}
            onChange={(event) => onChange({ postalCode: event.target.value })}
          />
          <TextField
            id={deliveryFieldId('address.colonia')}
            label={copy.colonia}
            value={values.colonia}
            maxLength={120}
            disabled={submitting}
            error={fieldErrors['address.colonia']}
            onChange={(event) => onChange({ colonia: event.target.value })}
          />
        </div>
      </section>
      {lines ? (
        <section className="rounded-3xl border border-border bg-white p-5 shadow-sm sm:p-6">
          <h2 className={AppTextStyles.h3}>{copy.lines}</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-border text-ink-muted">
                <tr>
                  <th className="w-14 px-2 py-2 text-center font-medium">{t.deliveryOrders.certificateForm.item}</th>
                  <th className="px-2 py-2 font-medium">{copy.description}</th>
                  <th className="w-32 px-2 py-2 font-medium">{copy.quantity}</th>
                  <th className="w-36 px-2 py-2 font-medium">{copy.unitPrice}</th>
                  <th className="w-36 px-2 py-2 font-medium">{copy.productAlias}</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line, index) => (
                  <tr key={line.id} className="border-b border-border align-top last:border-0">
                    <td className="px-2 py-3 text-center font-medium text-ink">{index + 1}</td>
                    <td className="px-2 py-3">
                      <Input
                        id={deliveryFieldId(`lines.${index}.description`)}
                        value={line.description}
                        maxLength={500}
                        disabled={submitting}
                        aria-invalid={Boolean(fieldErrors[`lines.${index}.description`])}
                        onChange={(event) => onLines(lines.map((item, itemIndex) => itemIndex === index ? { ...item, description: event.target.value } : item))}
                      />
                    </td>
                    <td className="px-2 py-3">
                      <Input
                        id={deliveryFieldId(`lines.${index}.quantity`)}
                        inputMode="decimal"
                        value={line.quantity}
                        disabled={submitting}
                        aria-invalid={Boolean(fieldErrors[`lines.${index}.quantity`])}
                        onChange={(event) => onLines(lines.map((item, itemIndex) => itemIndex === index ? { ...item, quantity: event.target.value } : item))}
                      />
                    </td>
                    <td className="px-2 py-3">
                      <Input
                        id={deliveryFieldId(`lines.${index}.unitPrice`)}
                        inputMode="decimal"
                        value={line.unitPrice}
                        disabled={submitting}
                        aria-invalid={Boolean(fieldErrors[`lines.${index}.unitPrice`])}
                        onChange={(event) => onLines(lines.map((item, itemIndex) => itemIndex === index ? { ...item, unitPrice: event.target.value } : item))}
                      />
                    </td>
                    <td className="px-2 py-3">
                      <Input
                        value={line.productAlias}
                        maxLength={120}
                        disabled={submitting}
                        aria-invalid={Boolean(fieldErrors[`lines.${index}.productAlias`])}
                        onChange={(event) => onLines(lines.map((item, itemIndex) => itemIndex === index ? { ...item, productAlias: event.target.value } : item))}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={submitting}>
          {submitting ? copy.saving : copy.save}
        </Button>
        <Button type="button" variant="secondary" className="assembly-card-button" disabled={submitting} onClick={onCancel}>
          {copy.cancel}
        </Button>
      </div>
    </form>
  )
}
