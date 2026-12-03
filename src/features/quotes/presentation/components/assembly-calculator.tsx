import type { ChangeEvent, ReactNode } from 'react'
import type { AssemblyCatalog } from '@/shared/i18n/types'
import type { Currency } from '@/features/clients/domain/client'
import { defaultPricingProfile, type PricingProfile } from '@/features/clients/domain/pricing-profile'
import {
  ajComponentsFor,
  applySellRate,
  ASSEMBLY_LAYER_VALUES,
  isPaymentTerms,
  newDigikeyRow,
  PCB_COLOR_VALUES,
  PCB_LAYER_VALUES,
  type AssemblyCalculation,
  type AssemblyFormValues,
  type ExchangeRateSource,
  type PaymentTerms,
  type UsdMxnRate,
} from '@/features/quotes/domain/assembly'
import { canonicalizeDecimal, normalizeDecimalInput } from '@/features/quotes/domain/money'
import { TextField, SelectField } from '@/features/clients/presentation/components/form-field'
import { formatDecimal, formatQuoteDate } from '@/features/quotes/presentation/format'
import { quoteFieldId } from '@/features/quotes/presentation/messages'
import { useI18n } from '@/shared/i18n'
import { AppTextStyles } from '@/shared/theme'
import { Button } from '@/shared/ui/button'
import { cn } from '@/shared/utils/cn'

const calcClass = 'border-brand-100 bg-brand-50 font-semibold text-brand-900'

export function AssemblyCalculator({
  assembly,
  currency,
  disabled,
  fieldErrors,
  preview,
  rate,
  rateStatus,
  profile,
  profileFailed,
  buyFollowsSell,
  onChange,
  onCurrency,
  onBuyEdited,
  onFactorsEdited,
  onTermsEdited,
}: {
  assembly: AssemblyFormValues
  currency: Currency | ''
  disabled: boolean
  fieldErrors: Record<string, string>
  preview: AssemblyCalculation | null
  rate: UsdMxnRate | null
  rateStatus: 'idle' | 'loading' | 'ready' | 'unavailable'
  profile: PricingProfile | null
  profileFailed: boolean
  buyFollowsSell: boolean
  onChange: (next: AssemblyFormValues) => void
  onCurrency: (currency: Currency | '') => void
  onBuyEdited: () => void
  onFactorsEdited: () => void
  onTermsEdited: () => void
}) {
  const { t, locale } = useI18n()
  const copy = t.quotes.assembly
  const form = t.quotes.form
  const money = currency || 'MXN'
  const calculated = preview?.assembly ?? null
  const usdLocked = currency === 'USD'

  function patch(partial: Partial<AssemblyFormValues>) {
    onChange({ ...assembly, ...partial })
  }

  function editSell(raw: string) {
    const matches = !usdLocked && rate != null && sameRate(raw, rate.rate)
    const source: ExchangeRateSource = matches ? 'frankfurter' : 'manual'
    onChange(applySellRate(assembly, raw, source, matches && rate ? rate.date : '', buyFollowsSell))
  }

  function editTerms(next: PaymentTerms) {
    onTermsEdited()
    const factors = profile ?? defaultPricingProfile()
    onChange({ ...assembly, paymentTerms: next, ajComponents: ajComponentsFor(next, factors) })
  }

  function editFactor(partial: Partial<AssemblyFormValues>) {
    onFactorsEdited()
    patch(partial)
  }

  const rateHint = sellHint(copy, rateStatus, assembly, rate, locale, usdLocked)
  const digikeyResults = alignDigikey(assembly.components.digikey, calculated?.components.digikey ?? [])

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-border bg-white p-5 shadow-sm sm:p-6">
        <h2 className={AppTextStyles.h3}>{copy.quoteData}</h2>
        <p className={cn(AppTextStyles.caption, 'mt-2')}>{copy.quoteDataHint}</p>
        <p className={cn(AppTextStyles.caption, 'mt-2')}>{profileFailed ? copy.profileDefaults : copy.profileHint}</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <TextField
            id={quoteFieldId('assembly.quantity')}
            label={copy.quantity}
            inputMode="numeric"
            value={assembly.quantity}
            disabled={disabled}
            error={fieldErrors['assembly.quantity']}
            onChange={(event) => patch({ quantity: event.target.value })}
          />
          <TextField
            id={quoteFieldId('assembly.usdSellRate')}
            label={copy.sellRate}
            hint={rateHint}
            inputMode="decimal"
            value={assembly.usdSellRate}
            readOnly={usdLocked}
            disabled={disabled}
            error={fieldErrors['assembly.usdSellRate']}
            onChange={(event) => editSell(event.target.value)}
          />
          <TextField
            id={quoteFieldId('assembly.usdBuyRate')}
            label={copy.buyRate}
            hint={copy.buyRateHint}
            inputMode="decimal"
            value={assembly.usdBuyRate}
            disabled={disabled}
            error={fieldErrors['assembly.usdBuyRate']}
            onChange={(event) => {
              onBuyEdited()
              patch({ usdBuyRate: event.target.value })
            }}
          />
          <SelectField
            id={quoteFieldId('assembly.paymentTerms')}
            label={copy.paymentTerms}
            hint={copy.paymentTermsHint}
            value={assembly.paymentTerms}
            disabled={disabled}
            onChange={(event) => {
              if (isPaymentTerms(event.target.value)) {
                editTerms(event.target.value)
              }
            }}
          >
            <option value="cash">{copy.terms.cash}</option>
            <option value="net_30">{copy.terms.net_30}</option>
            <option value="net_60">{copy.terms.net_60}</option>
            <option value="net_90">{copy.terms.net_90}</option>
          </SelectField>
          <SelectField
            id={quoteFieldId('currency')}
            label={form.currency}
            hint={copy.currencyHint}
            value={currency}
            disabled={disabled}
            error={fieldErrors.currency}
            onChange={(event) => {
              const value = event.target.value
              onCurrency(value === 'MXN' || value === 'USD' ? value : '')
            }}
          >
            <option value="">—</option>
            <option value="MXN">MXN</option>
            <option value="USD">USD</option>
          </SelectField>
        </div>
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-3">
          <Check
            id="quote-show-vat-legend"
            label={copy.showVatLegend}
            hint={copy.showVatLegendHint}
            checked={assembly.showVatLegend}
            disabled={disabled}
            onChange={(checked) => patch({ showVatLegend: checked })}
          />
          <Check
            id="quote-include-components"
            label={copy.addComponents}
            checked={assembly.includeComponents}
            disabled={disabled}
            onChange={(checked) => patch({ includeComponents: checked })}
          />
          <Check
            id="quote-include-pcb"
            label={copy.addPcb}
            checked={assembly.includePcb}
            disabled={disabled}
            onChange={(checked) => patch({ includePcb: checked })}
          />
        </div>
        <FactorBox title={copy.factors}>
          <TextField
            id={quoteFieldId('assembly.ivaFactor')}
            label={copy.ivaFactor}
            inputMode="decimal"
            value={assembly.ivaFactor}
            disabled={disabled}
            error={fieldErrors['assembly.ivaFactor']}
            onChange={(event) => editFactor({ ivaFactor: event.target.value })}
          />
          <TextField
            id={quoteFieldId('assembly.isrFactor')}
            label={copy.isrFactor}
            inputMode="decimal"
            value={assembly.isrFactor}
            disabled={disabled}
            error={fieldErrors['assembly.isrFactor']}
            onChange={(event) => editFactor({ isrFactor: event.target.value })}
          />
          <TextField
            id={quoteFieldId('assembly.dhlUsd')}
            label={copy.dhlCost}
            inputMode="decimal"
            value={assembly.dhlUsd}
            disabled={disabled}
            error={fieldErrors['assembly.dhlUsd']}
            onChange={(event) => editFactor({ dhlUsd: event.target.value })}
          />
        </FactorBox>
      </section>

      <section
        className={cn(
          'rounded-3xl border border-border bg-white p-5 shadow-sm sm:p-6',
          !assembly.includeComponents && 'pointer-events-none opacity-45',
        )}
      >
        <SectionHead title={copy.componentsTitle} hint={copy.componentsHint} tag={copy.usdTag.replace('{currency}', money)} />
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <TextField
            id={quoteFieldId('assembly.components.excelName')}
            label={copy.excelName}
            value={assembly.components.excelName}
            maxLength={160}
            disabled={disabled}
            error={fieldErrors['assembly.components.excelName']}
            onChange={(event) => patch({ components: { ...assembly.components, excelName: event.target.value } })}
          />
          <TextField
            id={quoteFieldId('assembly.components.mpnCount')}
            label={copy.mpnCount}
            inputMode="numeric"
            value={assembly.components.mpnCount}
            disabled={disabled}
            error={fieldErrors['assembly.components.mpnCount']}
            onChange={(event) => patch({ components: { ...assembly.components, mpnCount: event.target.value } })}
          />
          <TextField
            id={quoteFieldId('assembly.components.unavailableCount')}
            label={copy.unavailableCount}
            inputMode="numeric"
            value={assembly.components.unavailableCount}
            disabled={disabled}
            error={fieldErrors['assembly.components.unavailableCount']}
            onChange={(event) =>
              patch({ components: { ...assembly.components, unavailableCount: event.target.value } })
            }
          />
          <TextField
            id={quoteFieldId('assembly.components.leadTime')}
            label={copy.leadTime}
            value={assembly.components.leadTime}
            maxLength={120}
            disabled={disabled}
            error={fieldErrors['assembly.components.leadTime']}
            onChange={(event) => patch({ components: { ...assembly.components, leadTime: event.target.value } })}
          />
        </div>
        <FactorBox title={copy.factors}>
          <TextField
            id={quoteFieldId('assembly.ajComponents')}
            label={copy.ajComponents}
            inputMode="decimal"
            value={assembly.ajComponents}
            disabled={disabled}
            error={fieldErrors['assembly.ajComponents']}
            onChange={(event) => editFactor({ ajComponents: event.target.value })}
          />
          <TextField
            id={quoteFieldId('assembly.ajDigikey')}
            label={copy.ajDigikey}
            inputMode="decimal"
            value={assembly.ajDigikey}
            disabled={disabled}
            error={fieldErrors['assembly.ajDigikey']}
            onChange={(event) => editFactor({ ajDigikey: event.target.value })}
          />
        </FactorBox>
        <h3 className={cn(AppTextStyles.caption, 'mt-5 font-semibold tracking-wide uppercase')}>Mouser</h3>
        <div className="mt-3 grid gap-4 sm:grid-cols-3">
          <TextField
            id={quoteFieldId('assembly.components.mouserUsd')}
            label={copy.mouserCost}
            inputMode="decimal"
            value={assembly.components.mouserUsd}
            disabled={disabled}
            error={fieldErrors['assembly.components.mouserUsd']}
            onChange={(event) => patch({ components: { ...assembly.components, mouserUsd: event.target.value } })}
          />
          <TextField id="assembly-mouser-iva" label={copy.mouserIva} value={shown(calculated?.components.mouserIvaUsd)} readOnly tabIndex={-1} className={calcClass} />
          <TextField id="assembly-mouser-aj" label={copy.mouserAj} value={shown(calculated?.components.mouserAjUsd)} readOnly tabIndex={-1} className={calcClass} />
        </div>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className={AppTextStyles.h3}>{copy.digikeyTitle}</h3>
            <p className={cn(AppTextStyles.caption, 'mt-1')}>{copy.digikeyHint}</p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={disabled || assembly.components.digikey.length >= 50}
            onClick={() =>
              patch({ components: { ...assembly.components, digikey: [...assembly.components.digikey, newDigikeyRow()] } })
            }
          >
            {copy.addDigikey}
          </Button>
        </div>
        {fieldErrors['assembly.components.digikey'] ? (
          <p className={cn(AppTextStyles.caption, 'mt-2 text-red-600')}>{fieldErrors['assembly.components.digikey']}</p>
        ) : null}
        {assembly.components.digikey.length === 0 ? (
          <p className={cn(AppTextStyles.bodySm, 'mt-3')}>{copy.digikeyEmpty}</p>
        ) : (
          <div className="mt-3 space-y-3">
            {assembly.components.digikey.map((row, index) => (
              <div key={row.key} className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
                <TextField
                  id={quoteFieldId(`assembly.components.digikey.${index}.digikeyUsd`)}
                  label={copy.digikeyCost}
                  inputMode="decimal"
                  value={row.digikeyUsd}
                  disabled={disabled}
                  error={fieldErrors[`assembly.components.digikey.${index}.digikeyUsd`]}
                  onChange={(event) => {
                    const digikey = assembly.components.digikey.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, digikeyUsd: event.target.value } : item,
                    )
                    patch({ components: { ...assembly.components, digikey } })
                  }}
                />
                <TextField id={`assembly-digikey-tax-${row.key}`} label={copy.digikeyTax} value={shown(digikeyResults[index]?.taxUsd)} readOnly tabIndex={-1} className={calcClass} />
                <TextField id={`assembly-digikey-aj-${row.key}`} label={copy.digikeyAj} value={shown(digikeyResults[index]?.ajUsd)} readOnly tabIndex={-1} className={calcClass} />
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={disabled}
                  onClick={() =>
                    patch({
                      components: {
                        ...assembly.components,
                        digikey: assembly.components.digikey.filter((item) => item.key !== row.key),
                      },
                    })
                  }
                >
                  {copy.removeDigikey}
                </Button>
              </div>
            ))}
          </div>
        )}
        <Results
          usd={shown(calculated?.components.totalUsd)}
          total={shown(assembly.includeComponents ? calculated?.components.chargedCurrency : calculated?.components.totalCurrency)}
          per={shown(calculated?.components.perPiece)}
          totalLabel={copy.totalInCurrency.replace('{currency}', money)}
          perLabel={copy.perPiece.replace('{currency}', money)}
          usdLabel={copy.totalUsd}
        />
      </section>

      <section
        className={cn(
          'rounded-3xl border border-border bg-white p-5 shadow-sm sm:p-6',
          !assembly.includePcb && 'pointer-events-none opacity-45',
        )}
      >
        <SectionHead title={copy.pcbTitle} hint={copy.pcbHint} tag={copy.usdTag.replace('{currency}', money)} />
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <TextField
            id={quoteFieldId('assembly.pcb.name')}
            label={copy.pcbName}
            value={assembly.pcb.name}
            maxLength={160}
            disabled={disabled}
            error={fieldErrors['assembly.pcb.name']}
            onChange={(event) => patch({ pcb: { ...assembly.pcb, name: event.target.value } })}
          />
          <SelectField
            id={quoteFieldId('assembly.pcb.layers')}
            label={copy.layers}
            value={assembly.pcb.layers}
            disabled={disabled}
            error={fieldErrors['assembly.pcb.layers']}
            onChange={(event) => patch({ pcb: { ...assembly.pcb, layers: event.target.value } })}
          >
            <option value="">{copy.layerEmpty}</option>
            {optionsWithCurrent(PCB_LAYER_VALUES, copy.pcbLayers, assembly.pcb.layers)}
          </SelectField>
          <TextField
            id={quoteFieldId('assembly.pcb.size')}
            label={copy.size}
            value={assembly.pcb.size}
            maxLength={80}
            disabled={disabled}
            error={fieldErrors['assembly.pcb.size']}
            onChange={(event) => patch({ pcb: { ...assembly.pcb, size: event.target.value } })}
          />
          <SelectField
            id={quoteFieldId('assembly.pcb.color')}
            label={copy.color}
            value={assembly.pcb.color}
            disabled={disabled}
            error={fieldErrors['assembly.pcb.color']}
            onChange={(event) => patch({ pcb: { ...assembly.pcb, color: event.target.value } })}
          >
            <option value="">{copy.colorEmpty}</option>
            {colorOptions(copy.colors, assembly.pcb.color)}
          </SelectField>
          <TextField
            id={quoteFieldId('assembly.pcb.leadTime')}
            label={copy.leadTime}
            value={assembly.pcb.leadTime}
            maxLength={120}
            disabled={disabled}
            error={fieldErrors['assembly.pcb.leadTime']}
            onChange={(event) => patch({ pcb: { ...assembly.pcb, leadTime: event.target.value } })}
          />
          <label className="block space-y-2" htmlFor={quoteFieldId('assembly.pcb.imageFilename')}>
            <span className={AppTextStyles.label}>{copy.imageName}</span>
            <input
              id={quoteFieldId('assembly.pcb.imageFilename')}
              type="file"
              accept="image/png,image/*"
              disabled={disabled}
              className="block w-full text-sm text-ink-muted file:mr-3 file:rounded-full file:border file:border-border file:bg-white file:px-3 file:py-2 file:text-sm file:font-semibold file:text-ink"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) {
                  patch({ pcb: { ...assembly.pcb, imageFilename: file.name } })
                }
              }}
            />
            <span className={AppTextStyles.caption}>
              {assembly.pcb.imageFilename ? `${assembly.pcb.imageFilename}. ` : ''}
              {copy.imageHint}
            </span>
          </label>
        </div>
        <FactorBox title={copy.factors}>
          <TextField
            id={quoteFieldId('assembly.ajPcb')}
            label={copy.ajPcb}
            inputMode="decimal"
            value={assembly.ajPcb}
            disabled={disabled}
            error={fieldErrors['assembly.ajPcb']}
            onChange={(event) => editFactor({ ajPcb: event.target.value })}
          />
          <TextField
            id={quoteFieldId('assembly.releaseFactor')}
            label={copy.releaseFactor}
            inputMode="decimal"
            value={assembly.releaseFactor}
            disabled={disabled}
            error={fieldErrors['assembly.releaseFactor']}
            onChange={(event) => editFactor({ releaseFactor: event.target.value })}
          />
        </FactorBox>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <TextField
            id={quoteFieldId('assembly.pcb.purchaseUsd')}
            label={copy.purchaseCost}
            inputMode="decimal"
            value={assembly.pcb.purchaseUsd}
            disabled={disabled}
            error={fieldErrors['assembly.pcb.purchaseUsd']}
            onChange={(event) => patch({ pcb: { ...assembly.pcb, purchaseUsd: event.target.value } })}
          />
          <TextField
            id={quoteFieldId('assembly.pcb.shippingUsd')}
            label={copy.shippingCost}
            inputMode="decimal"
            value={assembly.pcb.shippingUsd}
            disabled={disabled}
            error={fieldErrors['assembly.pcb.shippingUsd']}
            onChange={(event) => patch({ pcb: { ...assembly.pcb, shippingUsd: event.target.value } })}
          />
          <TextField id="assembly-pcb-tax" label={copy.taxUsd} value={shown(calculated?.pcb.taxUsd)} readOnly tabIndex={-1} className={calcClass} />
          <TextField id="assembly-pcb-release" label={copy.releaseUsd} value={shown(calculated?.pcb.releaseUsd)} readOnly tabIndex={-1} className={calcClass} />
          <TextField id="assembly-pcb-total" label={copy.pcbTotalUsd} value={shown(calculated?.pcb.totalUsd)} readOnly tabIndex={-1} className={calcClass} />
          <TextField id="assembly-pcb-aj" label={copy.pcbAjUsd} value={shown(calculated?.pcb.ajUsd)} readOnly tabIndex={-1} className={calcClass} />
        </div>
        <Results
          usd={shown(calculated?.pcb.ajUsd)}
          total={shown(assembly.includePcb ? calculated?.pcb.chargedCurrency : calculated?.pcb.totalCurrency)}
          per={shown(calculated?.pcb.perPiece)}
          totalLabel={copy.totalInCurrency.replace('{currency}', money)}
          perLabel={copy.perPcb.replace('{currency}', money)}
          usdLabel={copy.pcbAjUsd}
        />
      </section>

      <section className="rounded-3xl border border-border bg-white p-5 shadow-sm sm:p-6">
        <SectionHead title={copy.assemblyTitle} hint={copy.assemblyHint} tag={copy.usdTag.replace('{currency}', money)} />
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <TextField
            id={quoteFieldId('assembly.assemblyService.name')}
            label={copy.serviceName}
            value={assembly.assemblyService.name}
            maxLength={160}
            disabled={disabled}
            error={fieldErrors['assembly.assemblyService.name']}
            onChange={(event) => patch({ assemblyService: { ...assembly.assemblyService, name: event.target.value } })}
          />
          <SelectField
            id={quoteFieldId('assembly.assemblyService.layers')}
            label={copy.layers}
            value={assembly.assemblyService.layers}
            disabled={disabled}
            onChange={(event) => patch({ assemblyService: { ...assembly.assemblyService, layers: event.target.value } })}
          >
            <option value="">{copy.layerEmpty}</option>
            {optionsWithCurrent(ASSEMBLY_LAYER_VALUES, copy.assemblyLayers, assembly.assemblyService.layers)}
          </SelectField>
          <TextField
            id={quoteFieldId('assembly.assemblyService.leadTime')}
            label={copy.leadTime}
            value={assembly.assemblyService.leadTime}
            maxLength={120}
            disabled={disabled}
            onChange={(event) => patch({ assemblyService: { ...assembly.assemblyService, leadTime: event.target.value } })}
          />
          <TextField
            id={quoteFieldId('assembly.assemblyService.mpn')}
            label={copy.mpn}
            inputMode="numeric"
            value={assembly.assemblyService.mpn}
            disabled={disabled}
            error={fieldErrors['assembly.assemblyService.mpn']}
            onChange={(event) => patch({ assemblyService: { ...assembly.assemblyService, mpn: event.target.value } })}
          />
          <TextField
            id={quoteFieldId('assembly.assemblyService.smt')}
            label={copy.smt}
            inputMode="numeric"
            value={assembly.assemblyService.smt}
            disabled={disabled}
            error={fieldErrors['assembly.assemblyService.smt']}
            onChange={(event) => patch({ assemblyService: { ...assembly.assemblyService, smt: event.target.value } })}
          />
          <TextField
            id={quoteFieldId('assembly.assemblyService.th')}
            label={copy.th}
            inputMode="numeric"
            value={assembly.assemblyService.th}
            disabled={disabled}
            error={fieldErrors['assembly.assemblyService.th']}
            onChange={(event) => patch({ assemblyService: { ...assembly.assemblyService, th: event.target.value } })}
          />
        </div>
        <FactorBox title={copy.factors}>
          <TextField
            id={quoteFieldId('assembly.ajAssembly')}
            label={copy.ajAssembly}
            inputMode="decimal"
            value={assembly.ajAssembly}
            disabled={disabled}
            error={fieldErrors['assembly.ajAssembly']}
            onChange={(event) => editFactor({ ajAssembly: event.target.value })}
          />
        </FactorBox>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <TextField
            id={quoteFieldId('assembly.assemblyService.costUsd')}
            label={copy.assemblyCost}
            inputMode="decimal"
            value={assembly.assemblyService.costUsd}
            disabled={disabled}
            error={fieldErrors['assembly.assemblyService.costUsd']}
            onChange={(event) => patch({ assemblyService: { ...assembly.assemblyService, costUsd: event.target.value } })}
          />
          <TextField id="assembly-service-tax" label={copy.taxUsd} value={shown(calculated?.assemblyService.taxUsd)} readOnly tabIndex={-1} className={calcClass} />
          <TextField id="assembly-service-aj" label={copy.assemblyAjUsd} value={shown(calculated?.assemblyService.ajUsd)} readOnly tabIndex={-1} className={calcClass} />
        </div>
        <Results
          usd={shown(calculated?.assemblyService.ajUsd)}
          total={shown(calculated?.assemblyService.chargedCurrency)}
          per={shown(calculated?.assemblyService.perPiece)}
          totalLabel={copy.totalInCurrency.replace('{currency}', money)}
          perLabel={copy.perAssembly.replace('{currency}', money)}
          usdLabel={copy.assemblyAjUsd}
        />
      </section>

      {calculated ? (
        <section className="rounded-3xl border border-border bg-white p-5 shadow-sm sm:p-6">
          <h2 className={AppTextStyles.h3}>{copy.calcLines}</h2>
          <p className={cn(AppTextStyles.caption, 'mt-2')}>{copy.calcLinesHint}</p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-border text-ink-muted">
                <tr>
                  <th className="px-2 py-2 font-medium">{form.description}</th>
                  <th className="px-2 py-2 font-medium">{`${form.unitPrice} (${money})`}</th>
                  <th className="px-2 py-2 font-medium">{form.quantity}</th>
                  <th className="px-2 py-2 font-medium">{`${form.lineTotal} (${money})`}</th>
                </tr>
              </thead>
              <tbody>
                {preview?.lines.map((line) => (
                  <tr key={`${line.calcSection ?? 'line'}-${line.description}`} className="border-b border-border last:border-0">
                    <th scope="row" className="px-2 py-3 font-medium whitespace-pre-line text-ink">
                      {line.description}
                    </th>
                    <td className="px-2 py-3 tabular-nums text-ink-muted">{formatDecimal(line.unitPrice)}</td>
                    <td className="px-2 py-3 tabular-nums text-ink-muted">{formatDecimal(line.quantity)}</td>
                    <td className="px-2 py-3 font-medium tabular-nums text-ink">{formatDecimal(line.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  )
}

function shown(value: string | null | undefined): string {
  return value ? formatDecimal(value) : '—'
}

function sameRate(raw: string, fetched: string): boolean {
  const left = canonicalizeDecimal(normalizeDecimalInput(raw), 6, 12)
  const right = canonicalizeDecimal(normalizeDecimalInput(fetched), 6, 12)
  return left.ok && right.ok && left.value === right.value
}

function sellHint(
  copy: AssemblyCatalog,
  status: 'idle' | 'loading' | 'ready' | 'unavailable',
  assembly: AssemblyFormValues,
  rate: UsdMxnRate | null,
  locale: string,
  usdLocked: boolean,
): string {
  if (usdLocked) {
    return copy.sellLocked
  }

  if (assembly.exchangeRateSource === 'frankfurter' && assembly.exchangeRateDate) {
    const base = copy.rateFrankfurter.replace('{date}', formatQuoteDate(assembly.exchangeRateDate, locale))
    return rate?.cached ? `${base} · ${copy.rateCached}` : base
  }

  if (status === 'loading') {
    return copy.rateLoading
  }

  if (status === 'unavailable') {
    return copy.rateUnavailable
  }

  return copy.rateManual
}

function alignDigikey(
  rows: AssemblyFormValues['components']['digikey'],
  results: AssemblyCalculation['assembly']['components']['digikey'],
): ({ taxUsd: string; ajUsd: string } | null)[] {
  let cursor = 0

  return rows.map((row) => {
    if (!row.digikeyUsd.trim()) {
      return null
    }

    const match = results[cursor] ?? null
    cursor += 1
    return match
  })
}

function optionsWithCurrent(
  values: readonly string[],
  labels: Record<string, string>,
  current: string,
) {
  const known = values.map((value) => (
    <option key={value} value={value}>
      {labels[layerKey(value)] ?? value}
    </option>
  ))

  if (current && !values.includes(current)) {
    known.push(
      <option key={current} value={current}>
        {current}
      </option>,
    )
  }

  return known
}

function layerKey(value: string): string {
  if (value.startsWith('10')) {
    return 'l10'
  }

  const digit = value.slice(0, 1)
  return `l${digit}`
}

function colorOptions(labels: Record<string, string>, current: string) {
  const pairs: [string, string][] = [
    ['Verde', 'green'],
    ['Morado', 'purple'],
    ['Rojo', 'red'],
    ['Amarillo', 'yellow'],
    ['Azul', 'blue'],
    ['Blanco', 'white'],
    ['Negro', 'black'],
  ]
  const options = pairs.map(([value, key]) => (
    <option key={value} value={value}>
      {labels[key] ?? value}
    </option>
  ))

  if (current && !PCB_COLOR_VALUES.includes(current as (typeof PCB_COLOR_VALUES)[number])) {
    options.push(
      <option key={current} value={current}>
        {current}
      </option>,
    )
  }

  return options
}

function FactorBox({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-4 rounded-2xl border border-dashed border-border-strong bg-surface-muted p-4">
      <h3 className={cn(AppTextStyles.caption, 'mb-3 font-semibold tracking-wide uppercase')}>{title}</h3>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </div>
  )
}

function SectionHead({ title, hint, tag }: { title: string; hint: string; tag: string }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className={AppTextStyles.h3}>{title}</h2>
        <p className={cn(AppTextStyles.caption, 'mt-2')}>{hint}</p>
      </div>
      <span className="inline-flex rounded-full border border-brand-100 bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-800">
        {tag}
      </span>
    </div>
  )
}

function Results({
  usd,
  total,
  per,
  usdLabel,
  totalLabel,
  perLabel,
}: {
  usd: string
  total: string
  per: string
  usdLabel: string
  totalLabel: string
  perLabel: string
}) {
  return (
    <div className="mt-5 grid gap-3 sm:grid-cols-3">
      <Result label={usdLabel} value={usd} />
      <Result label={totalLabel} value={total} />
      <Result label={perLabel} value={per} />
    </div>
  )
}

function Result({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-brand-100 bg-brand-50 px-4 py-3">
      <p className={AppTextStyles.caption}>{label}</p>
      <p className="mt-1 text-lg font-semibold tracking-tight text-brand-900 tabular-nums">{value}</p>
    </div>
  )
}

function Check({
  id,
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  id: string
  label: string
  hint?: string
  checked: boolean
  disabled: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="flex items-start gap-3" htmlFor={id}>
      <input
        id={id}
        type="checkbox"
        className="mt-0.5 size-4 rounded border-border accent-brand-700"
        checked={checked}
        disabled={disabled}
        onChange={(event: ChangeEvent<HTMLInputElement>) => onChange(event.target.checked)}
      />
      <span>
        <span className={AppTextStyles.label}>{label}</span>
        {hint ? <span className={cn(AppTextStyles.caption, 'mt-1 block')}>{hint}</span> : null}
      </span>
    </label>
  )
}
