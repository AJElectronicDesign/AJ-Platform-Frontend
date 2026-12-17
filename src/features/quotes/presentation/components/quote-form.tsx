import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { ClientDetail, Currency } from '@/features/clients/domain/client'
import { mapClientError } from '@/features/clients/domain/map-client-error'
import { useClientRepository } from '@/features/clients/presentation/use-client-repository'
import { applySellRate, type AssemblyFormValues, type ExchangeRateSource } from '@/features/quotes/domain/assembly'
import { formatEntryDecimal, previewQuoteTotals, roundQuotedRate } from '@/features/quotes/domain/money'
import { isQuoteType, type QuoteFormValues } from '@/features/quotes/domain/quote'
import { AssemblyCalculator } from '@/features/quotes/presentation/components/assembly-calculator'
import { AssemblySummary } from '@/features/quotes/presentation/components/assembly-summary'
import { ClientPicker, type PickedClient } from '@/features/quotes/presentation/components/client-picker'
import { QuoteItemsEditor } from '@/features/quotes/presentation/components/quote-items-editor'
import { ServiceQuoteBody } from '@/features/quotes/presentation/components/service-items'
import { QuoteTotals } from '@/features/quotes/presentation/components/quote-totals'
import { useAssemblyPreview } from '@/features/quotes/presentation/use-assembly-preview'
import { useAssemblyResources } from '@/features/quotes/presentation/use-assembly-resources'
import { useLineQuotePreview } from '@/features/quotes/presentation/use-line-quote-preview'
import { quoteFieldId } from '@/features/quotes/presentation/messages'
import { AreaField, SelectField, TextField } from '@/features/clients/presentation/components/form-field'
import { StatusBanner } from '@/features/clients/presentation/components/status-banner'
import { useI18n } from '@/shared/i18n'
import { AppTextStyles } from '@/shared/theme'
import { Button } from '@/shared/ui/button'
import { cn } from '@/shared/utils/cn'

type ClientLoad = 'idle' | 'loading' | 'ready' | 'inactive' | 'error'

export function QuoteForm({
  mode,
  quoteId,
  initial,
  lockedClient,
  submitting,
  fieldErrors,
  banner,
  bannerAction,
  saveHint = null,
  onSubmit,
  onCancel,
}: {
  mode: 'create' | 'edit'
  quoteId?: string | null
  initial: QuoteFormValues
  lockedClient: PickedClient | null
  submitting: boolean
  fieldErrors: Record<string, string>
  banner: string | null
  bannerAction?: ReactNode
  /** Short note next to the save button. */
  saveHint?: string | null
  onSubmit: (values: QuoteFormValues, pcbFiles: ReadonlyMap<string, File>) => void
  onCancel: () => void
}) {
  const { t } = useI18n()
  const copy = t.quotes.form
  const repository = useClientRepository()
  const [values, setValues] = useState(initial)
  const [summary, setSummary] = useState<PickedClient | null>(lockedClient)
  const [client, setClient] = useState<ClientDetail | null>(null)
  const [clientStatus, setClientStatus] = useState<ClientLoad>(values.clientId ? 'loading' : 'idle')

  useEffect(() => {
    if (!values.clientId || !repository) {
      if (!values.clientId) {
        setClient(null)
        setClientStatus('idle')
      }

      return
    }

    const controller = new AbortController()
    setClientStatus('loading')

    void repository
      .get(values.clientId, { signal: controller.signal })
      .then((next) => {
        if (controller.signal.aborted) {
          return
        }

        setClient(next)
        setSummary({
          id: next.id,
          legalName: next.legalName,
          tradeName: next.tradeName,
          rfc: next.rfc,
          currency: next.currency,
        })

        if (mode === 'create' && !next.isActive) {
          setClientStatus('inactive')
          return
        }

        setClientStatus('ready')
        setValues((current) => {
          if (mode === 'edit' || current.clientId !== next.id || current.currency) {
            return current
          }

          return { ...current, currency: next.currency }
        })
      })
      .catch((error: unknown) => {
        if (mapClientError(error).aborted || controller.signal.aborted) {
          return
        }

        setClient(null)
        setClientStatus('error')
      })

    return () => controller.abort()
  }, [mode, repository, values.clientId])

  useEffect(() => {
    if (!client || client.id !== values.clientId || !values.requestedByContactId) {
      return
    }

    const stillThere = client.contacts.some((contact) => contact.id === values.requestedByContactId)

    if (!stillThere) {
      setValues((current) =>
        current.requestedByContactId === values.requestedByContactId
          ? { ...current, requestedByContactId: '' }
          : current,
      )
    }
  }, [client, values.clientId, values.requestedByContactId])

  const fieldsEnabled = mode === 'edit' || clientStatus === 'ready'
  const assemblyMode = values.type === 'assemblies'
  const serviceMode = values.type === 'projects' || values.type === 'services_material'
  const preview = previewQuoteTotals(values.items, assemblyMode || (serviceMode && values.addVat) ? false : values.includeVat, values.vatPercent)
  const selectedContact = client?.contacts.find((contact) => contact.id === values.requestedByContactId) ?? null
  const pcbFiles = useRef(new Map<string, File>())
  const previousMxn = useRef<{
    sell: string
    buy: string
    source: ExchangeRateSource
    date: string
  } | null>(null)
  const replaceAssembly = useCallback((updater: (current: AssemblyFormValues) => AssemblyFormValues) => {
    setValues((current) => ({ ...current, assembly: updater(current.assembly) }))
  }, [])
  const serviceFactorsApplied = useRef('')
  const resources = useAssemblyResources({
    mode,
    enabled: assemblyMode || serviceMode,
    clientId: values.clientId,
    paymentTermsDays: client?.paymentTermsDays,
    clientReady: clientStatus === 'ready',
    currency: values.currency,
    replaceAssembly,
    onAutomaticRate: (next, followBuy) => {
      setValues((current) => {
        if (current.type !== 'projects' && current.type !== 'services_material') return current
        if (current.exchangeRate.trim()) return current
        if (current.currency === 'USD') {
          return {
            ...current,
            exchangeRate: '1.00',
            usdBuyRate: followBuy ? '1.00' : current.usdBuyRate,
            exchangeRateSource: 'manual',
            exchangeRateDate: '',
          }
        }
        if (current.currency !== 'MXN') return current
        const sell = roundQuotedRate(next.rate)
        return {
          ...current,
          exchangeRate: sell,
          usdBuyRate: followBuy ? sell : current.usdBuyRate,
          exchangeRateSource: 'frankfurter',
          exchangeRateDate: next.date,
        }
      })
    },
  })
  const legalName = client?.legalName ?? summary?.legalName ?? ''
  const live = useAssemblyPreview({
    enabled: assemblyMode && fieldsEnabled,
    currency: values.currency,
    clientLegalName: legalName,
    assembly: values.assembly,
  })
  const lineLive = useLineQuotePreview({
    enabled: serviceMode && fieldsEnabled,
    type: values.type,
    currency: values.currency,
    clientLegalName: legalName,
    values,
  })

  useEffect(() => {
    if (mode !== 'create' || !serviceMode || !resources.profile || serviceFactorsApplied.current === values.clientId) {
      return
    }
    serviceFactorsApplied.current = values.clientId
    setValues((current) => ({
      ...current,
      isrFactor: formatEntryDecimal(resources.profile?.isrFactor ?? current.isrFactor),
      ajFactor: formatEntryDecimal(resources.profile?.ajComponents30 ?? current.ajFactor),
    }))
  }, [mode, resources.profile, serviceMode, values.clientId])

  function patch(partial: Partial<QuoteFormValues>) {
    setValues((current) => ({ ...current, ...partial }))
  }

  function changeCurrency(next: Currency | '') {
    setValues((current) => {
      if (current.type === 'projects' || current.type === 'services_material') {
        if (next === 'USD' && current.captureCurrency !== 'MXN') {
          if (current.currency !== 'USD') {
            previousMxn.current = {
              sell: current.exchangeRate,
              buy: current.usdBuyRate,
              source: current.exchangeRateSource,
              date: current.exchangeRateDate,
            }
          }
          return {
            ...current,
            currency: 'USD',
            exchangeRate: '1.00',
            usdBuyRate: current.usdBuyRate || '1.00',
            exchangeRateSource: 'manual',
            exchangeRateDate: '',
          }
        }
        if (next === 'MXN' && previousMxn.current?.sell && previousMxn.current.sell !== '1' && previousMxn.current.sell !== '1.00') {
          const saved = previousMxn.current
          return {
            ...current,
            currency: 'MXN',
            exchangeRate: saved.sell,
            usdBuyRate: saved.buy,
            exchangeRateSource: saved.source,
            exchangeRateDate: saved.date,
          }
        }
        if (next === 'MXN' && resources.rate) {
          const sell = roundQuotedRate(resources.rate.rate)
          return {
            ...current,
            currency: 'MXN',
            exchangeRate: sell,
            usdBuyRate: resources.buyFollowsSell.current ? sell : current.usdBuyRate,
            exchangeRateSource: 'frankfurter',
            exchangeRateDate: resources.rate.date,
          }
        }
        return { ...current, currency: next }
      }

      if (current.type !== 'assemblies') {
        return { ...current, currency: next }
      }

      if (next === 'USD' && current.assembly.captureCurrency !== 'MXN') {
        if (current.currency !== 'USD') {
          previousMxn.current = {
            sell: current.assembly.usdSellRate,
            buy: current.assembly.usdBuyRate,
            source: current.assembly.exchangeRateSource,
            date: current.assembly.exchangeRateDate,
          }
        }

        return {
          ...current,
          currency: 'USD',
          assembly: applySellRate(current.assembly, '1', 'manual', '', resources.buyFollowsSell.current),
        }
      }

      if (next === 'MXN') {
        const saved = previousMxn.current
        const fetched = resources.rate

        if (saved?.sell && saved.sell !== '1') {
          const restored = applySellRate(
            current.assembly,
            saved.sell,
            saved.source,
            saved.date,
            resources.buyFollowsSell.current,
          )

          return {
            ...current,
            currency: 'MXN',
            assembly: resources.buyFollowsSell.current ? restored : { ...restored, usdBuyRate: saved.buy },
          }
        }

        if (fetched) {
          return {
            ...current,
            currency: 'MXN',
            assembly: applySellRate(
              current.assembly,
              roundQuotedRate(fetched.rate),
              'frankfurter',
              fetched.date,
              resources.buyFollowsSell.current,
            ),
          }
        }

        return {
          ...current,
          currency: 'MXN',
          assembly: applySellRate(current.assembly, '', 'manual', '', resources.buyFollowsSell.current),
        }
      }

      return { ...current, currency: next }
    })
  }

  /** A USD quote captured in MXN needs the real rate; captured in USD the rate is 1. */
  function changeCaptureCurrency(next: Currency) {
    setValues((current) => {
      const lineMode = current.type === 'projects' || current.type === 'services_material'
      if (lineMode) {
        const base = { ...current, captureCurrency: next }
        if (current.currency !== 'USD') return base
        if (next === 'USD') {
          if (current.exchangeRate && current.exchangeRate !== '1' && current.exchangeRate !== '1.00') {
            previousMxn.current = {
              sell: current.exchangeRate,
              buy: current.usdBuyRate,
              source: current.exchangeRateSource,
              date: current.exchangeRateDate,
            }
          }
          return { ...base, exchangeRate: '1.00', usdBuyRate: '1.00', exchangeRateSource: 'manual', exchangeRateDate: '' }
        }
        const saved = previousMxn.current
        if (saved?.sell && saved.sell !== '1' && saved.sell !== '1.00') {
          return { ...base, exchangeRate: saved.sell, usdBuyRate: saved.buy, exchangeRateSource: saved.source, exchangeRateDate: saved.date }
        }
        if (resources.rate) {
          const sell = roundQuotedRate(resources.rate.rate)
          return { ...base, exchangeRate: sell, usdBuyRate: sell, exchangeRateSource: 'frankfurter', exchangeRateDate: resources.rate.date }
        }
        return { ...base, exchangeRate: '', usdBuyRate: '', exchangeRateSource: 'manual', exchangeRateDate: '' }
      }
      if (current.type !== 'assemblies') return current
      const assembly = { ...current.assembly, captureCurrency: next }
      if (current.currency !== 'USD') return { ...current, assembly }
      const follow = resources.buyFollowsSell.current
      if (next === 'USD') {
        const sell = current.assembly.usdSellRate
        if (sell && sell !== '1') {
          previousMxn.current = {
            sell,
            buy: current.assembly.usdBuyRate,
            source: current.assembly.exchangeRateSource,
            date: current.assembly.exchangeRateDate,
          }
        }
        return { ...current, assembly: applySellRate(assembly, '1', 'manual', '', follow) }
      }
      const saved = previousMxn.current
      if (saved?.sell && saved.sell !== '1') {
        return { ...current, assembly: applySellRate(assembly, saved.sell, saved.source, saved.date, follow) }
      }
      if (resources.rate) {
        return {
          ...current,
          assembly: applySellRate(assembly, roundQuotedRate(resources.rate.rate), 'frankfurter', resources.rate.date, follow),
        }
      }
      return { ...current, assembly: applySellRate(assembly, '', 'manual', '', follow) }
    })
  }

  function selectClient(next: PickedClient) {
    setSummary(next)
    setValues((current) => ({
      ...current,
      clientId: next.id,
      currency: next.currency,
      requestedByContactId: '',
      requestedByName: '',
      requestedByEmail: '',
    }))
  }

  function clearClient() {
    setSummary(null)
    setClient(null)
    setValues((current) => ({
      ...current,
      clientId: '',
      currency: '',
      requestedByContactId: '',
      requestedByName: '',
      requestedByEmail: '',
    }))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!fieldsEnabled || submitting) {
      return
    }

    onSubmit(values, pcbFiles.current)
  }

  return (
    <form className="space-y-6" onSubmit={handleSubmit} noValidate>
      {banner ? <StatusBanner action={bannerAction}>{banner}</StatusBanner> : null}
      {clientStatus === 'inactive' ? <StatusBanner>{copy.clientInactive}</StatusBanner> : null}
      {clientStatus === 'error' && mode === 'create' ? (
        <StatusBanner>{t.quotes.errors.clientNotFound}</StatusBanner>
      ) : null}

      <section className="rounded-3xl border border-border bg-white p-5 shadow-sm sm:p-6">
        <ClientPicker
          id={quoteFieldId('clientId')}
          selected={summary}
          locked={mode === 'edit'}
          error={fieldErrors.clientId}
          actionLabel={copy.changeClient}
          onSelect={selectClient}
          onClear={mode === 'edit' ? undefined : clearClient}
        />
        {mode === 'create' && !values.clientId ? (
          <p className={cn(AppTextStyles.bodySm, 'mt-4')}>{copy.clientFirst}</p>
        ) : null}
      </section>

      <div className={cn('grid items-start gap-6', assemblyMode || serviceMode ? '' : 'lg:grid-cols-[minmax(0,1fr)_18rem]')}>
        {assemblyMode ? (
          <AssemblySummary
            currency={values.currency}
            preview={live.preview}
            status={live.status}
            error={live.error}
            addVat={values.assembly.addVat}
          />
        ) : null}
        <div className="space-y-6">
          <section className="rounded-3xl border border-border bg-white p-5 shadow-sm sm:p-6">
            <h2 className={AppTextStyles.h3}>{copy.generalInfo}</h2>
            <div className="assembly-fields mt-5">
              <SelectField
                id={quoteFieldId('type')}
                label={copy.type}
                value={values.type}
                disabled={!fieldsEnabled}
                error={fieldErrors.type}
                onChange={(event) => {
                  const value = event.target.value
                  patch({ type: isQuoteType(value) ? value : '' })
                }}
              >
                <option value="">—</option>
                <option value="assemblies">{t.quotes.type.assemblies}</option>
                <option value="projects">{t.quotes.type.projects}</option>
                <option value="services_material">{t.quotes.type.services_material}</option>
              </SelectField>
              <TextField
                id={quoteFieldId('projectName')}
                label={copy.projectName}
                className="field-span-2"
                value={values.projectName}
                maxLength={200}
                disabled={!fieldsEnabled}
                error={fieldErrors.projectName}
                onChange={(event) => patch({ projectName: event.target.value })}
              />
              <SelectField
                id={quoteFieldId('requestedByContactId')}
                label={copy.requestedBy}
                hint={copy.requestedByHint}
                value={values.requestedByContactId}
                disabled={!fieldsEnabled || clientStatus === 'loading'}
                error={fieldErrors.requestedByContactId}
                onChange={(event) => patch({ requestedByContactId: event.target.value })}
              >
                <option value="">{copy.requestedByManual}</option>
                {client?.contacts.map((contact) => (
                  <option key={contact.id} value={contact.id}>
                    {contact.name}
                  </option>
                ))}
              </SelectField>
              {assemblyMode || serviceMode ? null : (
                <SelectField
                  id={quoteFieldId('currency')}
                  label={copy.currency}
                  value={values.currency}
                  disabled={!fieldsEnabled}
                  error={fieldErrors.currency}
                  onChange={(event) => {
                    const value = event.target.value
                    changeCurrency(value === 'MXN' || value === 'USD' ? value : '')
                  }}
                >
                  <option value="">—</option>
                  <option value="MXN">MXN</option>
                  <option value="USD">USD</option>
                </SelectField>
              )}
              {clientStatus === 'loading' ? (
                <p className={cn(AppTextStyles.caption, 'field-span-full')}>{copy.contactsLoading}</p>
              ) : null}
              {clientStatus === 'error' && mode === 'edit' ? (
                <p className={cn(AppTextStyles.caption, 'field-span-full')}>{copy.contactsUnavailable}</p>
              ) : null}
              {selectedContact ? (
                <p className={cn(AppTextStyles.bodySm, 'field-span-full')}>
                  {selectedContact.name}
                  {selectedContact.email ? ` · ${selectedContact.email}` : ''}
                </p>
              ) : (
                <>
                  <TextField
                    id={quoteFieldId('requestedByName')}
                    label={copy.name}
                    value={values.requestedByName}
                    maxLength={200}
                    disabled={!fieldsEnabled}
                    error={fieldErrors.requestedByName}
                    onChange={(event) => patch({ requestedByName: event.target.value })}
                  />
                  <TextField
                    id={quoteFieldId('requestedByEmail')}
                    label={copy.email}
                    type="email"
                    value={values.requestedByEmail}
                    maxLength={320}
                    disabled={!fieldsEnabled}
                    error={fieldErrors.requestedByEmail}
                    onChange={(event) => patch({ requestedByEmail: event.target.value })}
                  />
                </>
              )}
              <TextField
                id={quoteFieldId('attentionTo')}
                label={copy.attentionTo}
                className="field-span-2"
                hint={copy.attentionHint}
                value={values.attentionTo}
                maxLength={200}
                disabled={!fieldsEnabled}
                error={fieldErrors.attentionTo}
                onChange={(event) => patch({ attentionTo: event.target.value })}
              />
              {assemblyMode || serviceMode ? null : (
                <TextField
                  id={quoteFieldId('exchangeRate')}
                  label={copy.exchangeRate}
                  hint={copy.exchangeHint}
                  inputMode="decimal"
                  value={values.exchangeRate}
                  disabled={!fieldsEnabled}
                  error={fieldErrors.exchangeRate}
                  onChange={(event) => patch({ exchangeRate: event.target.value })}
                />
              )}
              {assemblyMode || serviceMode ? null : (
                <>
                  <TextField
                    id={quoteFieldId('deliveryTime')}
                    label={copy.deliveryTime}
                    value={values.deliveryTime}
                    maxLength={200}
                    disabled={!fieldsEnabled}
                    error={fieldErrors.deliveryTime}
                    onChange={(event) => patch({ deliveryTime: event.target.value })}
                  />
                  <TextField
                    id={quoteFieldId('validUntil')}
                    label={copy.validUntil}
                    type="date"
                    value={values.validUntil}
                    disabled={!fieldsEnabled}
                    error={fieldErrors.validUntil}
                    onChange={(event) => patch({ validUntil: event.target.value })}
                  />
                  <div className="field-span-full">
                    <AreaField
                      id={quoteFieldId('notes')}
                      label={copy.notes}
                      value={values.notes}
                      maxLength={2000}
                      disabled={!fieldsEnabled}
                      error={fieldErrors.notes}
                      onChange={(event) => patch({ notes: event.target.value })}
                    />
                  </div>
                </>
              )}
              {assemblyMode || serviceMode ? null : (
                <>
                  <label className="field-span-full flex items-center gap-3">
                    <input
                      id="quote-includeVat"
                      type="checkbox"
                      className="size-4 rounded border-border accent-brand-700"
                      checked={values.includeVat}
                      disabled={!fieldsEnabled}
                      onChange={(event) => patch({ includeVat: event.target.checked })}
                    />
                    <span className={AppTextStyles.label}>{copy.includeVat}</span>
                  </label>
                  <TextField
                    id={quoteFieldId('vatRate')}
                    label={copy.vatRate}
                    hint={copy.vatHint}
                    inputMode="decimal"
                    value={values.vatPercent}
                    disabled={!fieldsEnabled}
                    error={fieldErrors.vatRate}
                    onChange={(event) => patch({ vatPercent: event.target.value })}
                  />
                </>
              )}
            </div>
          </section>

          {assemblyMode ? (
            <AssemblyCalculator
              assembly={values.assembly}
              currency={values.currency}
              disabled={!fieldsEnabled}
              fieldErrors={fieldErrors}
              preview={live.preview}
              rate={resources.rate}
              rateStatus={resources.rateStatus}
              profile={resources.profile}
              profileFailed={resources.profileFailed}
              buyFollowsSell={resources.buyFollowsSell.current}
              onChange={(next) => replaceAssembly(() => next)}
              onCurrency={changeCurrency}
              onCaptureCurrency={changeCaptureCurrency}
              onBuyEdited={() => {
                resources.buyFollowsSell.current = false
              }}
              onFactorsEdited={resources.markFactorsTouched}
              onTermsEdited={resources.markTermsTouched}
              onPcbFile={(cardKey, file) => {
                pcbFiles.current.set(cardKey, file)
              }}
              assemblyImageName={values.assemblyImageName}
              assemblyHasImage={values.assemblyHasImage}
              onAssemblyImage={(file) => {
                pcbFiles.current.set('assembly-image', file)
                patch({ assemblyImageName: file.name, assemblyImageCleared: false })
              }}
              onRemoveAssemblyImage={() => {
                pcbFiles.current.delete('assembly-image')
                patch({ assemblyImageName: '', assemblyHasImage: false, assemblyImageCleared: true })
              }}
            />
          ) : null}

          {serviceMode ? (
            <ServiceQuoteBody
              addVat={values.addVat}
              isrFactor={values.isrFactor}
              ajFactor={values.ajFactor}
              sellRate={values.exchangeRate}
              buyRate={values.usdBuyRate}
              issuedOn={values.issuedOn}
              deliveryTime={values.deliveryTime}
              currency={values.currency}
              captureCurrency={values.captureCurrency || values.currency}
              items={values.items}
              withImage={values.type === 'services_material'}
              errors={fieldErrors}
              disabled={!fieldsEnabled}
              quoteId={quoteId}
              server={
                lineLive.calculation
                  ? {
                      lines: lineLive.calculation.lineQuote.lines.map((line) => ({
                        unitPrice: line.unitPrice,
                        lineTotal: line.lineTotal,
                      })),
                      subtotal: lineLive.calculation.subtotal,
                      vatAmount: lineLive.calculation.vatAmount,
                      total: lineLive.calculation.total,
                    }
                  : null
              }
              onPatch={(partial) => {
                if (partial.currency !== undefined) changeCurrency(partial.currency)
                if (partial.captureCurrency !== undefined) changeCaptureCurrency(partial.captureCurrency)
                const rest = { ...partial }
                delete rest.currency
                delete rest.captureCurrency
                if (rest.usdBuyRate !== undefined) resources.buyFollowsSell.current = false
                if (rest.exchangeRate !== undefined) {
                  patch({ ...rest, exchangeRateSource: 'manual', exchangeRateDate: '' })
                  return
                }
                if (Object.keys(rest).length > 0) patch(rest)
              }}
              onItems={(items) => patch({ items })}
              onImage={(key, file) => pcbFiles.current.set(key, file)}
              onRemoveImage={(key) => {
                pcbFiles.current.delete(key)
                patch({
                  items: values.items.map((row) =>
                    row.key === key ? { ...row, imageName: '', hasImage: false, imageCleared: true } : row,
                  ),
                })
              }}
            />
          ) : null}

          {assemblyMode || serviceMode ? null : (
          <QuoteItemsEditor
            items={values.items}
            currency={values.currency || 'MXN'}
            lineTotals={preview.lines.map((line) => line.lineTotal)}
            errors={fieldErrors}
            disabled={!fieldsEnabled}
            onChange={(items) => patch({ items })}
          />
          )}
        </div>

        {assemblyMode || serviceMode ? null : (
          <QuoteTotals
            title={copy.preview}
            hint={copy.previewHint}
            currency={values.currency || 'MXN'}
            subtotal={preview.subtotal}
            vatAmount={preview.vatAmount}
            total={preview.total}
            includeVat={values.includeVat}
            vatPercent={values.vatPercent}
          />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3">
        {saveHint ? <p className="text-sm text-ink-muted">{saveHint}</p> : null}
        <Button type="button" variant="secondary" onClick={onCancel} disabled={submitting}>
          {copy.cancel}
        </Button>
        <Button type="submit" disabled={!fieldsEnabled || submitting}>
          {submitting ? copy.saving : assemblyMode || serviceMode ? t.quotes.assembly.generate : copy.save}
        </Button>
      </div>
    </form>
  )
}
