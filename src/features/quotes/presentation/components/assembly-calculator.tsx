import { captureCopy } from '@/features/quotes/presentation/capture-copy'
import { isCaptureCurrency, sellRateLocked } from '@/features/quotes/domain/capture-currency'
import { useState, type ReactNode } from 'react'
import type { Currency } from '@/features/clients/domain/client'
import type { PricingProfile } from '@/features/clients/domain/pricing-profile'
import {
  ajComponentsFor,
  applyPartToAllCards,
  applySellRate,
  ASSEMBLY_LAYER_VALUES,
  defaultPricingProfile,
  emptyCard,
  isPaymentTerms,
  newDigikeyRow,
  PCB_COLOR_VALUES,
  PCB_LAYER_VALUES,
  setCardPart,
  type AssemblyCalculation,
  type AssemblyFormValues,
  type CardFormValues,
  type ExchangeRateSource,
  type PaymentTerms,
  type UsdMxnRate,
} from '@/features/quotes/domain/assembly'
import { assemblyServiceAmounts, componentAmounts, pcbAmounts } from '@/features/quotes/domain/component-amounts'
import { canonicalizeDecimal, normalizeDecimalInput } from '@/features/quotes/domain/money'
import { SelectField, TextField } from '@/features/clients/presentation/components/form-field'
import { formatResult, formatQuoteDate } from '@/features/quotes/presentation/format'
import { quoteFieldId } from '@/features/quotes/presentation/messages'
import { useI18n } from '@/shared/i18n'
import type { AssemblyCatalog } from '@/shared/i18n/types'
import { AppTextStyles } from '@/shared/theme'
import { Button } from '@/shared/ui/button'
import { FilePicker } from '@/shared/ui/file-picker'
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
  onChange,
  onCurrency,
  onCaptureCurrency,
  onBuyEdited,
  onFactorsEdited,
  onTermsEdited,
  buyFollowsSell,
  onPcbFile,
  assemblyImageName = '',
  assemblyHasImage = false,
  onAssemblyImage,
  onRemoveAssemblyImage,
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
  onCaptureCurrency?: (currency: Currency) => void
  onBuyEdited: () => void
  onFactorsEdited: () => void
  onTermsEdited: () => void
  onPcbFile?: (cardKey: string, file: File) => void
  assemblyImageName?: string
  assemblyHasImage?: boolean
  onAssemblyImage?: (file: File) => void
  onRemoveAssemblyImage?: () => void
}) {
  const { t, locale } = useI18n()
  const copy = captureCopy(t.quotes.assembly, assembly.captureCurrency)
  const [active, setActive] = useState(0)
  const index = Math.min(active, Math.max(assembly.cards.length - 1, 0))
  const card = assembly.cards[index]
  const money = currency || 'MXN'
  const usdLocked = sellRateLocked(currency, assembly.captureCurrency)
  const iva = assembly.addVat ? '1.16' : '1'
  void preview

  function patch(partial: Partial<AssemblyFormValues>) {
    onChange({ ...assembly, ...partial })
  }

  function patchCard(partial: Partial<CardFormValues>) {
    if (!card) return
    const cards = assembly.cards.map((item, itemIndex) => (itemIndex === index ? { ...item, ...partial } : item))
    patch({ cards })
  }

  function editSell(raw: string) {
    const matches = !usdLocked && rate != null && sameRate(raw, rate.rate)
    const source: ExchangeRateSource = matches ? 'frankfurter' : 'manual'
    onChange(applySellRate(assembly, raw, source, matches && rate ? rate.date : '', buyFollowsSell))
  }

  function editTerms(next: PaymentTerms) {
    onTermsEdited()
    const factors = profile ?? defaultPricingProfile()
    patch({ paymentTerms: next, ajComponents: ajComponentsFor(next, factors) })
  }

  return (
    <div className="space-y-6">
      <aside className="rounded-3xl border border-border bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <h2 className={AppTextStyles.h3}>{copy.cardsTitle}</h2>
          <Button type="button" size="sm" className="assembly-card-button" disabled={disabled || assembly.cards.length >= 20} onClick={() => { const next = [...assembly.cards, emptyCard(`${copy.cardsTitle} ${assembly.cards.length + 1}`)]; patch({ cards: next }); setActive(next.length - 1) }}>
            {copy.addCard}
          </Button>
        </div>
        {fieldErrors['assembly.cards'] ? <p className="mt-2 text-sm text-red-600">{fieldErrors['assembly.cards']}</p> : null}
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {assembly.cards.map((item, itemIndex) => (
            <li key={item.key} className={cn('rounded-2xl border p-3', itemIndex === index ? 'border-brand-500 bg-brand-50' : 'border-border')}>
              <p className={cn('font-medium', itemIndex === index ? 'text-brand-900' : 'text-ink')}>{item.name || `${copy.cardsTitle} ${itemIndex + 1}`}</p>
              <div className="mt-2 flex gap-2">
                <Button type="button" size="sm" variant="secondary" className="assembly-card-button" onClick={() => setActive(itemIndex)}>{copy.editCard}</Button>
                <Button type="button" size="sm" variant="ghost" className="assembly-card-button" disabled={disabled || assembly.cards.length === 1} onClick={() => { const cards = assembly.cards.filter((entry) => entry.key !== item.key); patch({ cards, includeComponents: cards.some((entry) => entry.includeComponents), includePcb: cards.some((entry) => entry.includePcb) }); setActive(0) }}>{copy.removeCard}</Button>
              </div>
            </li>
          ))}
        </ul>
      </aside>
      <div className="space-y-6">
        <section className="rounded-3xl border border-border bg-white p-5 shadow-sm sm:p-6">
          <h2 className={AppTextStyles.h3}>{copy.quoteData}</h2>
          <p className={cn(AppTextStyles.caption, 'mt-2')}>{copy.quoteDataHint}</p>
          {profileFailed ? <p className={cn(AppTextStyles.caption, 'mt-2')}>{copy.profileDefaults}</p> : null}
          <div className="assembly-fields mt-5">
            <TextField id={quoteFieldId('assembly.issuedOn')} label={copy.issuedOn} type="date" value={assembly.issuedOn} disabled={disabled} error={fieldErrors['assembly.issuedOn']} onChange={(event) => patch({ issuedOn: event.target.value })} />
            <TextField id={quoteFieldId('assembly.quantity')} label={copy.quantity} inputMode="numeric" value={assembly.quantity} disabled={disabled} error={fieldErrors['assembly.quantity']} onChange={(event) => patch({ quantity: event.target.value })} />
            <SelectField id={quoteFieldId('currency')} label={t.quotes.form.currency} hint={copy.currencyHint} value={currency} disabled={disabled} error={fieldErrors.currency} onChange={(event) => onCurrency(event.target.value === 'MXN' || event.target.value === 'USD' ? event.target.value : '')}>
              <option value="">—</option>
              <option value="MXN">MXN</option>
              <option value="USD">USD</option>
            </SelectField>
            <SelectField id={quoteFieldId('assembly.captureCurrency')} label={copy.captureCurrency} value={assembly.captureCurrency} disabled={disabled} onChange={(event) => { if (isCaptureCurrency(event.target.value)) onCaptureCurrency?.(event.target.value) }}>
              <option value="MXN">MXN</option>
              <option value="USD">USD</option>
            </SelectField>
          </div>
          <div className="assembly-fields-3 mt-4">
            <TextField id={quoteFieldId('assembly.usdSellRate')} label={copy.sellRate} hint={sellHint(copy, rateStatus, assembly, rate, locale, usdLocked)} inputMode="decimal" value={assembly.usdSellRate} readOnly={usdLocked} disabled={disabled} error={fieldErrors['assembly.usdSellRate']} onChange={(event) => editSell(event.target.value)} />
            <TextField id={quoteFieldId('assembly.usdBuyRate')} label={copy.buyRate} hint={copy.buyRateHint} inputMode="decimal" value={assembly.usdBuyRate} disabled={disabled} error={fieldErrors['assembly.usdBuyRate']} onChange={(event) => { onBuyEdited(); patch({ usdBuyRate: event.target.value }) }} />
            <SelectField id={quoteFieldId('assembly.paymentTerms')} label={copy.paymentTerms} hint={copy.paymentTermsHint} value={assembly.paymentTerms} disabled={disabled} error={fieldErrors['assembly.paymentTerms']} onChange={(event) => { if (isPaymentTerms(event.target.value)) editTerms(event.target.value) }}>
              <option value="">—</option>
              <option value="net_30">{copy.terms.net_30}</option>
              <option value="net_60">{copy.terms.net_60}</option>
              <option value="net_90">{copy.terms.net_90}</option>
              <option value="net_120">{copy.terms.net_120}</option>
            </SelectField>
          </div>
          <div className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
            <label className="flex items-start gap-3">
              <input id="quote-add-vat" type="checkbox" className="mt-1 size-4 accent-brand-700" checked={assembly.addVat} disabled={disabled} onChange={(event) => patch({ addVat: event.target.checked })} />
              <span>
                <span className={AppTextStyles.label}>{copy.addVat}</span>
                <span className={cn(AppTextStyles.caption, 'mt-1 block')}>{copy.addVatHint}</span>
              </span>
            </label>
            {assembly.cards.length > 1 ? <label className="flex items-start gap-3">
              <input id="quote-add-components" type="checkbox" className="mt-1 size-4 accent-brand-700" checked={assembly.cards.length > 0 && assembly.cards.every((item) => item.includeComponents)} disabled={disabled} onChange={(event) => onChange(applyPartToAllCards(assembly, 'includeComponents', event.target.checked))} />
              <span className={AppTextStyles.label}>{copy.addComponentsAll}</span>
            </label> : null}
            {assembly.cards.length > 1 ? <label className="flex items-start gap-3">
              <input id="quote-add-pcb" type="checkbox" className="mt-1 size-4 accent-brand-700" checked={assembly.cards.length > 0 && assembly.cards.every((item) => item.includePcb)} disabled={disabled} onChange={(event) => onChange(applyPartToAllCards(assembly, 'includePcb', event.target.checked))} />
              <span className={AppTextStyles.label}>{copy.addPcbAll}</span>
            </label> : null}
          </div>
          <div className="assembly-fields mt-4">
            <TextField id="assembly-iva-factor" label={copy.ivaFactor} value={iva} readOnly hint={copy.ivaLocked} inputClassName={calcClass} />
            <div id={quoteFieldId('assembly.image')} tabIndex={-1}>
              <span className={AppTextStyles.label}>{t.quotes.form.image}</span>
              <div className="mt-2">
                <FilePicker
                  accept="image/png,image/jpeg"
                  fileName={assemblyImageName || null}
                  disabled={disabled}
                  onFile={(file) => onAssemblyImage?.(file)}
                />
              </div>
              {fieldErrors['assembly.image'] ? <p className="mt-1 text-sm text-red-600">{fieldErrors['assembly.image']}</p> : null}
              {assemblyHasImage || assemblyImageName ? (
                <Button type="button" size="sm" variant="ghost" className="assembly-card-button mt-2" disabled={disabled} onClick={() => onRemoveAssemblyImage?.()}>
                  {copy.removeDigikey}
                </Button>
              ) : null}
            </div>
          </div>
        </section>

        {card ? <CardEditor card={card} index={index} currency={currency} disabled={disabled} fieldErrors={fieldErrors} copy={copy} money={money} onChange={patchCard} onFactorsEdited={onFactorsEdited} assembly={assembly} onAssembly={patch} onPcbFile={onPcbFile} onlyCard={assembly.cards.length === 1} onPart={(part, value) => { const next = setCardPart(assembly, card.key, part, value); onChange(next); if (next.cards.length < assembly.cards.length) setActive(0) }} /> : null}
      </div>
    </div>
  )
}

function CardEditor({
  card,
  index,
  currency,
  disabled,
  fieldErrors,
  copy,
  onChange,
  onFactorsEdited,
  assembly,
  onAssembly,
  onPcbFile,
  onlyCard = false,
  onPart,
}: {
  card: CardFormValues
  index: number
  currency: Currency | ''
  disabled: boolean
  fieldErrors: Record<string, string>
  copy: AssemblyCatalog
  money: string
  onChange: (partial: Partial<CardFormValues>) => void
  onFactorsEdited: () => void
  assembly: AssemblyFormValues
  onAssembly: (partial: Partial<AssemblyFormValues>) => void
  onPcbFile?: (cardKey: string, file: File) => void
  onlyCard?: boolean
  onPart: (part: 'includeComponents' | 'includePcb' | 'includeAssembly', value: boolean) => void
}) {
  const parts = [card.includeComponents, card.includePcb, card.includeAssembly].filter(Boolean).length
  /** The only card keeps at least one part. Turning off the last part of another card removes it. */
  const keepsLast = (included: boolean) => onlyCard && included && parts === 1
  const base = `assembly.cards.${index}`
  const pendingDigikey = card.components.pendingDigikeyUsd
  const ivaFactor = assembly.addVat ? '1.16' : '1'
  const amounts = componentAmounts({
    mouserUsd: card.components.mouserUsd,
    ivaFactor,
    isrComponents: assembly.isrComponents,
    ajComponents: assembly.ajComponents,
    ajDigikey: assembly.ajDigikey,
    dhlComponentsUsd: assembly.dhlComponentsUsd,
    digikey: card.components.digikey,
    pendingDigikeyUsd: pendingDigikey,
    sellRate: assembly.usdSellRate,
    quantity: assembly.quantity,
    currency,
    captureCurrency: assembly.captureCurrency,
  })
  const moneyCode = currency === 'USD' ? 'USD' : 'MXN'
  const shared = {
    ivaFactor,
    sellRate: assembly.usdSellRate,
    quantity: assembly.quantity,
    currency,
    captureCurrency: assembly.captureCurrency,
  }
  const pcbMoney = pcbAmounts({
    purchaseUsd: card.pcb.purchaseUsd,
    shippingUsd: card.pcb.shippingUsd,
    isrPcb: assembly.isrPcb,
    releaseFactor: assembly.releaseFactor,
    dhlPcbUsd: assembly.dhlPcbUsd,
    ajPcb: assembly.ajPcb,
    ...shared,
  })
  const assemblyMoney = assemblyServiceAmounts({
    costUsd: card.assemblyService.costUsd,
    isrAssembly: assembly.isrAssembly,
    ajAssembly: assembly.ajAssembly,
    ...shared,
  })
  function factor(partial: Partial<AssemblyFormValues>) {
    onFactorsEdited()
    onAssembly(partial)
  }
  return (
    <section className="space-y-6 rounded-3xl border border-border bg-white p-5 shadow-sm sm:p-6">
      <div className="assembly-fields">
        <TextField id={quoteFieldId(`${base}.name`)} label={copy.cardName} className="field-span-2" value={card.name} disabled={disabled} error={fieldErrors[`${base}.name`]} onChange={(event) => onChange({ name: event.target.value })} />
      </div>
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        <label className="flex items-start gap-3">
          <input id={`card-components-${card.key}`} type="checkbox" className="mt-1 size-4 accent-brand-700" checked={card.includeComponents} disabled={disabled || keepsLast(card.includeComponents)} onChange={(event) => onPart('includeComponents', event.target.checked)} />
          <span className={AppTextStyles.label}>{copy.addComponents}</span>
        </label>
        <label className="flex items-start gap-3">
          <input id={`card-pcb-${card.key}`} type="checkbox" className="mt-1 size-4 accent-brand-700" checked={card.includePcb} disabled={disabled || keepsLast(card.includePcb)} onChange={(event) => onPart('includePcb', event.target.checked)} />
          <span className={AppTextStyles.label}>{copy.addPcb}</span>
        </label>
        <label className="flex items-start gap-3">
          <input id={`card-assembly-${card.key}`} type="checkbox" className="mt-1 size-4 accent-brand-700" checked={card.includeAssembly} disabled={disabled || keepsLast(card.includeAssembly)} onChange={(event) => onPart('includeAssembly', event.target.checked)} />
          <span className={AppTextStyles.label}>{copy.addAssembly}</span>
        </label>
      </div>
      {card.includeComponents ? <div className="space-y-4">
        <h3 className={AppTextStyles.h3}>{copy.componentsTitle}</h3>
        <CardBlock title={copy.blockGeneral}>
          <TextField id={quoteFieldId(`${base}.components.excelName`)} label={copy.excelName} className="field-span-2" value={card.components.excelName} disabled={disabled} error={fieldErrors[`${base}.components.excelName`]} onChange={(event) => onChange({ components: { ...card.components, excelName: event.target.value } })} />
          <TextField id={quoteFieldId(`${base}.components.mpnCount`)} label={copy.mpnCount} inputMode="numeric" value={card.components.mpnCount} disabled={disabled} error={fieldErrors[`${base}.components.mpnCount`]} onChange={(event) => onChange({ components: { ...card.components, mpnCount: event.target.value } })} />
          <TextField id={quoteFieldId(`${base}.components.unavailableCount`)} label={copy.unavailableCount} inputMode="numeric" value={card.components.unavailableCount} disabled={disabled} error={fieldErrors[`${base}.components.unavailableCount`]} onChange={(event) => onChange({ components: { ...card.components, unavailableCount: event.target.value } })} />
          <TextField id={quoteFieldId(`${base}.components.leadTime`)} label={copy.leadTime} value={card.components.leadTime} disabled={disabled} error={fieldErrors[`${base}.components.leadTime`]} onChange={(event) => onChange({ components: { ...card.components, leadTime: event.target.value } })} />
        </CardBlock>
        <CardBlock title={copy.blockFactors}>
          <TextField id={`components-iva-${card.key}`} label={copy.ivaFactor} value={ivaFactor} readOnly inputClassName={calcClass} />
          <TextField id={quoteFieldId('assembly.isrComponents')} label={copy.isrComponents} inputMode="decimal" value={assembly.isrComponents} disabled={disabled} error={fieldErrors['assembly.isrComponents']} onChange={(event) => factor({ isrComponents: event.target.value })} />
          <TextField id={quoteFieldId('assembly.dhlComponentsUsd')} label={copy.dhlComponents} inputMode="decimal" value={assembly.dhlComponentsUsd} disabled={disabled} error={fieldErrors['assembly.dhlComponentsUsd']} onChange={(event) => factor({ dhlComponentsUsd: event.target.value })} />
          <TextField id={quoteFieldId('assembly.ajComponents')} label={copy.ajComponents} inputMode="decimal" value={assembly.ajComponents} disabled={disabled} error={fieldErrors['assembly.ajComponents']} onChange={(event) => factor({ ajComponents: event.target.value })} />
          <TextField id={quoteFieldId('assembly.ajDigikey')} label={copy.ajDigikey} inputMode="decimal" value={assembly.ajDigikey} disabled={disabled} error={fieldErrors['assembly.ajDigikey']} onChange={(event) => factor({ ajDigikey: event.target.value })} />
        </CardBlock>
        <CardBlock title={copy.blockCosts}>
          <div className="field-span-full space-y-3">
            <h5 className="font-medium text-ink">{copy.mouserGroup}</h5>
            <div className="assembly-fields">
              <TextField id={quoteFieldId(`${base}.components.mouserUsd`)} label={copy.mouserCost} inputMode="decimal" value={card.components.mouserUsd} disabled={disabled} error={fieldErrors[`${base}.components.mouserUsd`]} onChange={(event) => onChange({ components: { ...card.components, mouserUsd: event.target.value } })} />
              <TextField id={`mouser-iva-${card.key}`} label={copy.mouserIva} value={shown(amounts.mouserIvaUsd)} readOnly inputClassName={calcClass} />
              <TextField id={`mouser-aj-${card.key}`} label={copy.mouserAj} value={shown(amounts.mouserAjUsd)} readOnly inputClassName={calcClass} />
            </div>
          </div>
          <div className="field-span-full space-y-3">
            <h5 className="font-medium text-ink">{copy.digikeyTitle}</h5>
            <div className="assembly-fields">
              <TextField id={quoteFieldId(`${base}.components.pendingDigikeyUsd`)} label={copy.digikeyCost} inputMode="decimal" value={pendingDigikey} disabled={disabled} error={fieldErrors[`${base}.components.pendingDigikeyUsd`]} onChange={(event) => onChange({ components: { ...card.components, pendingDigikeyUsd: event.target.value } })} />
              <TextField id="dk-pending-tax" label={copy.digikeyTax} value={shown(amounts.pendingDigikeyTaxUsd)} readOnly inputClassName={calcClass} />
              <TextField id="dk-pending-aj" label={copy.digikeyAj} value={shown(amounts.pendingDigikeyAjUsd)} readOnly inputClassName={calcClass} />
              <Button type="button" size="sm" variant="secondary" className="assembly-card-button" disabled={disabled || !pendingDigikey.trim()} onClick={() => onChange({ components: { ...card.components, pendingDigikeyUsd: '', digikey: [...card.components.digikey, { ...newDigikeyRow(), digikeyUsd: pendingDigikey.trim() }] } })}>{copy.addDigikey}</Button>
            </div>
            {card.components.digikey.map((row, rowIndex) => (
              <div key={row.key} className="flex items-end gap-4">
                <div className="assembly-fields min-w-0 flex-1">
                <TextField id={quoteFieldId(`${base}.components.digikey.${rowIndex}.digikeyUsd`)} label={copy.digikeyCost} inputMode="decimal" value={row.digikeyUsd} disabled={disabled} error={fieldErrors[`${base}.components.digikey.${rowIndex}.digikeyUsd`]} onChange={(event) => onChange({ components: { ...card.components, digikey: card.components.digikey.map((item, itemIndex) => itemIndex === rowIndex ? { ...item, digikeyUsd: event.target.value } : item) } })} />
                <TextField id={`dk-tax-${row.key}`} label={copy.digikeyTax} value={shown(amounts.digikeyTaxUsd[rowIndex])} readOnly inputClassName={calcClass} />
                <TextField id={`dk-aj-${row.key}`} label={copy.digikeyAj} value={shown(amounts.digikeyAjUsd[rowIndex])} readOnly inputClassName={calcClass} />
                </div>
                <Button type="button" size="sm" variant="ghost" className="assembly-card-button" disabled={disabled} onClick={() => onChange({ components: { ...card.components, digikey: card.components.digikey.filter((item) => item.key !== row.key) } })}>{copy.removeDigikey}</Button>
              </div>
            ))}
          </div>
        </CardBlock>
        <CardBlock title={copy.blockTotals}>
          <TextField id={`components-total-usd-${card.key}`} label={copy.totalComponentsUsd} value={shown(amounts.totalUsd)} readOnly inputClassName={calcClass} />
          <TextField id={`components-total-currency-${card.key}`} label={copy.totalComponentsCurrency.replace('{currency}', moneyCode)} value={shown(amounts.totalCurrency)} readOnly inputClassName={calcClass} />
          <TextField id={`components-per-piece-${card.key}`} label={copy.perComponent.replace('{currency}', moneyCode)} value={shown(amounts.perPiece)} readOnly inputClassName={calcClass} />
        </CardBlock>
      </div> : null}
      {card.includePcb ? <div className="space-y-4">
        <h3 className={AppTextStyles.h3}>{copy.pcbTitle}</h3>
        <CardBlock title={copy.blockGeneral}>
          <TextField id={quoteFieldId(`${base}.pcb.name`)} label={copy.pcbName} className="field-span-2" value={card.pcb.name} disabled={disabled} onChange={(event) => onChange({ pcb: { ...card.pcb, name: event.target.value } })} />
          <SelectField id={quoteFieldId(`${base}.pcb.layers`)} label={copy.layers} value={card.pcb.layers} disabled={disabled} onChange={(event) => onChange({ pcb: { ...card.pcb, layers: event.target.value } })}>
            <option value="">{copy.layerEmpty}</option>
            {PCB_LAYER_VALUES.map((value) => <option key={value} value={value}>{value}</option>)}
          </SelectField>
          <TextField id={quoteFieldId(`${base}.pcb.size`)} label={copy.size} value={card.pcb.size} disabled={disabled} onChange={(event) => onChange({ pcb: { ...card.pcb, size: event.target.value } })} />
          <div className="assembly-field block space-y-2 text-sm">
            <span className={AppTextStyles.label}>{copy.imageName}</span>
            <FilePicker
              accept="image/png,image/jpeg"
              disabled={disabled}
              fileName={card.pcb.imageFilename || null}
              onFile={(file) => {
                onPcbFile?.(card.key, file)
                onChange({ pcb: { ...card.pcb, imageFilename: file.name } })
              }}
            />
          </div>
          <SelectField id={quoteFieldId(`${base}.pcb.color`)} label={copy.color} value={card.pcb.color} disabled={disabled} onChange={(event) => onChange({ pcb: { ...card.pcb, color: event.target.value } })}>
            <option value="">{copy.colorEmpty}</option>
            {PCB_COLOR_VALUES.map((value) => <option key={value} value={value}>{value}</option>)}
          </SelectField>
          <TextField id={quoteFieldId(`${base}.pcb.leadTime`)} label={copy.leadTime} value={card.pcb.leadTime} disabled={disabled} onChange={(event) => onChange({ pcb: { ...card.pcb, leadTime: event.target.value } })} />
        </CardBlock>
        <CardBlock title={copy.blockFactors}>
          <TextField id={`pcb-iva-${card.key}`} label={copy.ivaFactor} value={ivaFactor} readOnly inputClassName={calcClass} />
          <TextField id={quoteFieldId('assembly.isrPcb')} label={copy.isrPcb} inputMode="decimal" value={assembly.isrPcb} disabled={disabled} error={fieldErrors['assembly.isrPcb']} onChange={(event) => factor({ isrPcb: event.target.value })} />
          <TextField id={quoteFieldId('assembly.dhlPcbUsd')} label={copy.dhlPcb} inputMode="decimal" value={assembly.dhlPcbUsd} disabled={disabled} error={fieldErrors['assembly.dhlPcbUsd']} onChange={(event) => factor({ dhlPcbUsd: event.target.value })} />
          <TextField id={quoteFieldId('assembly.ajPcb')} label={copy.ajPcb} inputMode="decimal" value={assembly.ajPcb} disabled={disabled} error={fieldErrors['assembly.ajPcb']} onChange={(event) => factor({ ajPcb: event.target.value })} />
          <TextField id={quoteFieldId('assembly.releaseFactor')} label={copy.releaseFactor} inputMode="decimal" value={assembly.releaseFactor} disabled={disabled} error={fieldErrors['assembly.releaseFactor']} onChange={(event) => factor({ releaseFactor: event.target.value })} />
        </CardBlock>
        <CardBlock title={copy.blockCosts}>
          <TextField id={quoteFieldId(`${base}.pcb.purchaseUsd`)} label={copy.purchaseCost} inputMode="decimal" value={card.pcb.purchaseUsd} disabled={disabled} error={fieldErrors[`${base}.pcb.purchaseUsd`]} onChange={(event) => onChange({ pcb: { ...card.pcb, purchaseUsd: event.target.value } })} />
          <TextField id={quoteFieldId(`${base}.pcb.shippingUsd`)} label={copy.shippingCost} inputMode="decimal" value={card.pcb.shippingUsd} disabled={disabled} error={fieldErrors[`${base}.pcb.shippingUsd`]} onChange={(event) => onChange({ pcb: { ...card.pcb, shippingUsd: event.target.value } })} />
          <TextField id={`pcb-tax-${card.key}`} label={copy.taxUsd} value={shown(pcbMoney.taxUsd)} readOnly inputClassName={calcClass} />
          <TextField id={`pcb-release-${card.key}`} label={copy.releaseUsd} value={shown(pcbMoney.extraUsd)} readOnly inputClassName={calcClass} />
          <TextField id={`pcb-total-usd-${card.key}`} label={copy.pcbTotalUsd} value={shown(pcbMoney.totalUsd)} readOnly inputClassName={calcClass} />
        </CardBlock>
        <CardBlock title={copy.blockTotals}>
          <TextField id={`pcb-aj-${card.key}`} label={copy.pcbAjUsd} value={shown(pcbMoney.ajUsd)} readOnly inputClassName={calcClass} />
          <TextField id={`pcb-total-currency-${card.key}`} label={copy.totalInCurrency.replace('{currency}', moneyCode)} value={shown(pcbMoney.totalCurrency)} readOnly inputClassName={calcClass} />
          <TextField id={`pcb-per-${card.key}`} label={copy.perPcb.replace('{currency}', moneyCode)} value={shown(pcbMoney.perPiece)} readOnly inputClassName={calcClass} />
        </CardBlock>
      </div> : null}
      {card.includeAssembly ? <div className="space-y-4">
        <h3 className={AppTextStyles.h3}>{copy.assemblyTitle}</h3>
        <CardBlock title={copy.blockGeneral}>
          <TextField id={quoteFieldId(`${base}.assemblyService.name`)} label={copy.serviceName} className="field-span-2" value={card.assemblyService.name} disabled={disabled} onChange={(event) => onChange({ assemblyService: { ...card.assemblyService, name: event.target.value } })} />
          <SelectField id={quoteFieldId(`${base}.assemblyService.layers`)} label={copy.layers} value={card.assemblyService.layers} disabled={disabled} onChange={(event) => onChange({ assemblyService: { ...card.assemblyService, layers: event.target.value } })}>
            <option value="">{copy.layerEmpty}</option>
            {ASSEMBLY_LAYER_VALUES.map((value) => <option key={value} value={value}>{value}</option>)}
          </SelectField>
          <TextField id={quoteFieldId(`${base}.assemblyService.mpn`)} label={copy.mpn} inputMode="numeric" value={card.assemblyService.mpn} disabled={disabled} onChange={(event) => onChange({ assemblyService: { ...card.assemblyService, mpn: event.target.value } })} />
          <TextField id={quoteFieldId(`${base}.assemblyService.smt`)} label={copy.smt} inputMode="numeric" value={card.assemblyService.smt} disabled={disabled} onChange={(event) => onChange({ assemblyService: { ...card.assemblyService, smt: event.target.value } })} />
          <TextField id={quoteFieldId(`${base}.assemblyService.th`)} label={copy.th} inputMode="numeric" value={card.assemblyService.th} disabled={disabled} onChange={(event) => onChange({ assemblyService: { ...card.assemblyService, th: event.target.value } })} />
          <TextField id={quoteFieldId(`${base}.assemblyService.leadTime`)} label={copy.leadTime} value={card.assemblyService.leadTime} disabled={disabled} onChange={(event) => onChange({ assemblyService: { ...card.assemblyService, leadTime: event.target.value } })} />
        </CardBlock>
        <CardBlock title={copy.blockFactors}>
          <TextField id={`assembly-iva-${card.key}`} label={copy.ivaFactor} value={ivaFactor} readOnly inputClassName={calcClass} />
          <TextField id={quoteFieldId('assembly.isrAssembly')} label={copy.isrAssembly} inputMode="decimal" value={assembly.isrAssembly} disabled={disabled} error={fieldErrors['assembly.isrAssembly']} onChange={(event) => factor({ isrAssembly: event.target.value })} />
          <TextField id={quoteFieldId('assembly.ajAssembly')} label={copy.ajAssembly} inputMode="decimal" value={assembly.ajAssembly} disabled={disabled} error={fieldErrors['assembly.ajAssembly']} onChange={(event) => factor({ ajAssembly: event.target.value })} />
          <TextField id={quoteFieldId('assembly.dhlAssemblyUsd')} label={copy.dhlAssembly} inputMode="decimal" value={assembly.dhlAssemblyUsd} disabled={disabled} error={fieldErrors['assembly.dhlAssemblyUsd']} onChange={(event) => factor({ dhlAssemblyUsd: event.target.value })} />
        </CardBlock>
        <CardBlock title={copy.blockCosts}>
          <TextField id={quoteFieldId(`${base}.assemblyService.costUsd`)} label={copy.assemblyCost} inputMode="decimal" value={card.assemblyService.costUsd} disabled={disabled} error={fieldErrors[`${base}.assemblyService.costUsd`]} onChange={(event) => onChange({ assemblyService: { ...card.assemblyService, costUsd: event.target.value } })} />
          <TextField id={`asm-tax-${card.key}`} label={copy.taxUsd} value={shown(assemblyMoney.taxUsd)} readOnly inputClassName={calcClass} />
          <TextField id={`asm-aj-${card.key}`} label={copy.assemblyAjUsd} value={shown(assemblyMoney.ajUsd)} readOnly inputClassName={calcClass} />
        </CardBlock>
        <CardBlock title={copy.blockTotals}>
          <TextField id={`asm-total-${card.key}`} label={copy.totalInCurrency.replace('{currency}', moneyCode)} value={shown(assemblyMoney.totalCurrency)} readOnly inputClassName={calcClass} />
          <TextField id={`asm-per-${card.key}`} label={copy.perAssembly.replace('{currency}', moneyCode)} value={shown(assemblyMoney.perPiece)} readOnly inputClassName={calcClass} />
        </CardBlock>
      </div> : null}
    </section>
  )
}

function CardBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-border p-4">
      <h4 className="font-semibold text-ink">{title}</h4>
      <div className="assembly-fields mt-4">{children}</div>
    </div>
  )
}

function shown(value: string | null | undefined): string {
  return formatResult(value, '—')
}

function sameRate(raw: string, fetched: string): boolean {
  const left = canonicalizeDecimal(normalizeDecimalInput(raw), 6, 12)
  const right = canonicalizeDecimal(normalizeDecimalInput(fetched), 6, 12)
  return left.ok && right.ok && left.value === right.value
}

function sellHint(copy: AssemblyCatalog, status: 'idle' | 'loading' | 'ready' | 'unavailable', assembly: AssemblyFormValues, rate: UsdMxnRate | null, locale: string, usdLocked: boolean): string {
  if (usdLocked) return copy.sellLocked
  if (assembly.exchangeRateSource === 'frankfurter' && assembly.exchangeRateDate) {
    const base = copy.rateFrankfurter.replace('{date}', formatQuoteDate(assembly.exchangeRateDate, locale))
    return rate?.cached && copy.rateCached ? `${base} · ${copy.rateCached}` : base
  }
  if (status === 'loading') return copy.rateLoading
  if (status === 'unavailable') return copy.rateUnavailable
  return copy.rateManual
}
