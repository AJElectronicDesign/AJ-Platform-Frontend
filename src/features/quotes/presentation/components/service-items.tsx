import { useEffect, useState } from 'react'
import { SelectField, TextField } from '@/features/clients/presentation/components/form-field'
import { serviceDocumentTotals, serviceIvaFactor, serviceLineAmounts } from '@/features/quotes/domain/service-line'
import { QUOTE_MAX_ITEMS, type QuoteLineForm } from '@/features/quotes/domain/quote'
import { formatResult } from '@/features/quotes/presentation/format'
import { quoteFieldId } from '@/features/quotes/presentation/messages'
import { useQuoteRepository } from '@/features/quotes/presentation/use-quote-repository'
import { FilePicker } from '@/shared/ui/file-picker'
import { useI18n } from '@/shared/i18n'
import { AppTextStyles } from '@/shared/theme'
import { Button } from '@/shared/ui/button'
import { cn } from '@/shared/utils/cn'

const calcClass = 'border-brand-100 bg-brand-50 font-semibold text-brand-900'

function blankLine(): QuoteLineForm {
  return { key: crypto.randomUUID(), lineId: null, description: '', quantity: '', unitPrice: '', imageName: '', hasImage: false }
}

function isBlank(item: QuoteLineForm): boolean {
  return !item.description.trim() && !item.quantity.trim() && !item.unitPrice.trim()
}

export interface ServiceServerTotals {
  lines: { unitPrice: string; lineTotal: string }[]
  subtotal: string
  vatAmount: string
  total: string
}

export function ServiceQuoteBody({
  addVat,
  isrFactor,
  ajFactor,
  sellRate,
  buyRate,
  issuedOn,
  deliveryTime,
  currency,
  items,
  withImage,
  quoteId,
  server,
  errors,
  disabled,
  onPatch,
  onItems,
  onImage,
  onRemoveImage,
}: {
  addVat: boolean
  isrFactor: string
  ajFactor: string
  sellRate: string
  buyRate: string
  issuedOn: string
  deliveryTime: string
  currency: string
  items: QuoteLineForm[]
  withImage: boolean
  quoteId?: string | null
  server?: ServiceServerTotals | null
  errors: Record<string, string>
  disabled: boolean
  onPatch: (partial: {
    addVat?: boolean
    isrFactor?: string
    ajFactor?: string
    exchangeRate?: string
    usdBuyRate?: string
    issuedOn?: string
    deliveryTime?: string
    currency?: '' | 'MXN' | 'USD'
  }) => void
  onItems: (items: QuoteLineForm[]) => void
  onImage: (key: string, file: File) => void
  onRemoveImage: (key: string) => void
}) {
  const { t } = useI18n()
  const copy = t.quotes.form
  const assembly = t.quotes.assembly
  const iva = serviceIvaFactor(addVat)
  const [editing, setEditing] = useState<string | null>(null)
  const localTotals = serviceDocumentTotals(
    items
      .filter((item) => item.quantity.trim() && item.unitPrice.trim())
      .map((item) => ({ capturedUnitPrice: item.unitPrice, quantity: item.quantity })),
    addVat,
    isrFactor,
    ajFactor,
  )
  const totals = server
    ? { subtotal: server.subtotal, vatAmount: server.vatAmount, total: server.total }
    : localTotals
  let serverIndex = 0

  return (
    <>
      <div className="assembly-fields mt-4">
        <TextField id={quoteFieldId('issuedOn')} label={assembly.issuedOn} type="date" value={issuedOn} disabled={disabled} error={errors.issuedOn} onChange={(event) => onPatch({ issuedOn: event.target.value })} />
        <TextField id={quoteFieldId('exchangeRate')} label={assembly.sellRate} inputMode="decimal" value={sellRate} disabled={disabled} error={errors.exchangeRate} onChange={(event) => onPatch({ exchangeRate: event.target.value })} />
        <TextField id={quoteFieldId('usdBuyRate')} label={assembly.buyRate} inputMode="decimal" value={buyRate} disabled={disabled} error={errors.usdBuyRate} onChange={(event) => onPatch({ usdBuyRate: event.target.value })} />
        <SelectField id={quoteFieldId('deliveryTime')} label={copy.deliveryTime} value={deliveryTime} disabled={disabled} error={errors.deliveryTime} onChange={(event) => onPatch({ deliveryTime: event.target.value })}>
          <option value="30">{assembly.terms.net_30}</option>
          <option value="60">{assembly.terms.net_60}</option>
          <option value="90">{assembly.terms.net_90}</option>
          <option value="120">{assembly.terms.net_120}</option>
        </SelectField>
        <SelectField id={quoteFieldId('currency')} label={copy.currency} value={currency} disabled={disabled} error={errors.currency} onChange={(event) => onPatch({ currency: event.target.value === 'MXN' || event.target.value === 'USD' ? event.target.value : '' })}>
          <option value="">—</option>
          <option value="MXN">MXN</option>
          <option value="USD">USD</option>
        </SelectField>
      </div>
      <label className="mt-4 flex items-start gap-3">
        <input type="checkbox" className="mt-1 size-4 accent-brand-700" checked={addVat} disabled={disabled} onChange={(event) => onPatch({ addVat: event.target.checked })} />
        <span className={AppTextStyles.label}>{assembly.addVat}</span>
      </label>

      <section className="rounded-3xl border border-border bg-white p-5 shadow-sm sm:p-6">
        <h2 className={AppTextStyles.h3}>{assembly.blockFactors}</h2>
        <div className="assembly-fields mt-5">
          <TextField id="service-iva" label={assembly.ivaFactor} value={iva} readOnly inputClassName={calcClass} />
          <TextField id={quoteFieldId('isrFactor')} label={copy.isrFactor} inputMode="decimal" value={isrFactor} disabled={disabled} error={errors.isrFactor} onChange={(event) => onPatch({ isrFactor: event.target.value })} />
          <TextField id={quoteFieldId('ajFactor')} label={copy.ajFactor} inputMode="decimal" value={ajFactor} disabled={disabled} error={errors.ajFactor} onChange={(event) => onPatch({ ajFactor: event.target.value })} />
        </div>
      </section>

      <section className="rounded-3xl border border-border bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className={AppTextStyles.h3}>{copy.items}</h2>
          <Button type="button" size="sm" className="assembly-card-button" disabled={disabled || items.length >= QUOTE_MAX_ITEMS} onClick={() => { const line = blankLine(); onItems([...items, line]); setEditing(line.key) }}>
            {copy.addItem}
          </Button>
        </div>
        {errors.items ? <p id={quoteFieldId('items')} className="mt-3 text-sm text-red-600">{errors.items}</p> : null}
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-border text-ink-muted">
              <tr>
                <th className="px-2 py-2 font-medium">{copy.itemNo}</th>
                <th className="px-2 py-2 font-medium">{copy.quantity}</th>
                <th className="px-2 py-2 font-medium">{copy.description}</th>
                <th className="px-2 py-2 font-medium">{copy.unitPrice}</th>
                <th className="px-2 py-2 font-medium">{copy.lineTotal}</th>
                {withImage ? <th className="px-2 py-2 font-medium">{copy.image}</th> : null}
                <th className="px-2 py-2 font-medium">{assembly.editCard}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => {
                const open = editing === item.key
                const money = serviceLineAmounts({
                  capturedUnitPrice: item.unitPrice,
                  quantity: item.quantity,
                  ivaFactor: iva,
                  isrFactor,
                  ajFactor,
                })
                const fromServer = !isBlank(item) ? server?.lines[serverIndex] : undefined
                if (!isBlank(item)) serverIndex += 1
                const shownUnit = fromServer?.unitPrice ?? money.finalUnit
                const shownAmount = fromServer?.lineTotal ?? money.amount
                const imageError = errors[`items.${index}.image`]
                return (
                  <tr key={item.key} className="border-b border-border align-top last:border-0">
                    <td className="px-2 py-3 font-medium text-ink">{index + 1}</td>
                    <td className="px-2 py-3">
                      {open ? (
                        <TextField id={quoteFieldId(`items.${index}.quantity`)} label={copy.quantity} value={item.quantity} disabled={disabled} error={errors[`items.${index}.quantity`]} onChange={(event) => onItems(items.map((row) => row.key === item.key ? { ...row, quantity: event.target.value } : row))} />
                      ) : <span>{item.quantity || '—'}</span>}
                    </td>
                    <td className="px-2 py-3">
                      {open ? (
                        <TextField id={quoteFieldId(`items.${index}.description`)} label={copy.description} value={item.description} disabled={disabled} error={errors[`items.${index}.description`]} onChange={(event) => onItems(items.map((row) => row.key === item.key ? { ...row, description: event.target.value } : row))} />
                      ) : <span>{item.description || '—'}</span>}
                    </td>
                    <td className="px-2 py-3">
                      {open ? (
                        <TextField id={quoteFieldId(`items.${index}.unitPrice`)} label={copy.unitPrice} inputMode="decimal" value={item.unitPrice} disabled={disabled} error={errors[`items.${index}.unitPrice`]} onChange={(event) => onItems(items.map((row) => row.key === item.key ? { ...row, unitPrice: event.target.value } : row))} />
                      ) : <span className="tabular-nums">{shownUnit ? `$${formatResult(shownUnit)}` : '—'}</span>}
                    </td>
                    <td className="px-2 py-3 font-medium tabular-nums text-ink">{shownAmount ? `$${formatResult(shownAmount)}` : '—'}</td>
                    {withImage ? (
                      <td className="px-2 py-3">
                        <div id={quoteFieldId(`items.${index}.image`)} tabIndex={-1}>
                          <FilePicker accept="image/png,image/jpeg" fileName={item.imageName || null} disabled={disabled} onFile={(file) => { onImage(item.key, file); onItems(items.map((row) => row.key === item.key ? { ...row, imageName: file.name, imageCleared: false } : row)) }} />
                          {item.imageName || item.hasImage ? (
                            <Button type="button" size="sm" variant="ghost" className="assembly-card-button mt-2" disabled={disabled} onClick={() => onRemoveImage(item.key)}>
                              {assembly.removeDigikey}
                            </Button>
                          ) : null}
                          {imageError ? <p className="mt-1 text-sm text-red-600">{imageError}</p> : null}
                          <LineThumb quoteId={quoteId ?? ''} lineId={item.lineId} hasImage={Boolean(item.hasImage) && !item.imageName} />
                        </div>
                      </td>
                    ) : null}
                    <td className="px-2 py-3">
                      <div className="flex gap-2">
                        <Button type="button" size="sm" variant="secondary" className="assembly-card-button" disabled={disabled || items.length === 0} onClick={() => setEditing(item.key)}>{assembly.editCard}</Button>
                        <Button type="button" size="sm" variant="ghost" className="assembly-card-button" disabled={disabled || items.length === 0} onClick={() => onItems(items.filter((row) => row.key !== item.key))}>{copy.removeItem}</Button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-6 flex justify-end">
          <div className="w-full max-w-xs space-y-2 rounded-2xl border border-border p-4">
            {addVat ? null : (
              <>
                <TotalRow label={copy.subtotal} value={totals?.subtotal} />
                <TotalRow label={copy.vat} value={totals?.vatAmount} />
              </>
            )}
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-semibold text-ink">{copy.total}</span>
              <span className="text-lg font-bold tabular-nums text-ink">{totals ? `$${formatResult(totals.total)}` : '—'}</span>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

function LineThumb({ quoteId, lineId, hasImage }: { quoteId: string; lineId?: string | null; hasImage: boolean }) {
  const repository = useQuoteRepository()
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!quoteId || !lineId || !hasImage) return
    const controller = new AbortController()
    let current: string | null = null
    void repository
      .getLineImage(quoteId, lineId, { signal: controller.signal })
      .then((blob) => {
        if (controller.signal.aborted) return
        current = URL.createObjectURL(blob)
        setUrl(current)
      })
      .catch(() => undefined)
    return () => {
      controller.abort()
      if (current) URL.revokeObjectURL(current)
    }
  }, [hasImage, lineId, quoteId, repository])

  if (!url) return null
  return <img src={url} alt="" className="mt-2 size-16 rounded-lg object-cover" />
}

function TotalRow({ label, value }: { label: string; value: string | undefined }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-3', AppTextStyles.bodySm)}>
      <span>{label}</span>
      <span className="tabular-nums">{value ? `$${formatResult(value)}` : '—'}</span>
    </div>
  )
}
