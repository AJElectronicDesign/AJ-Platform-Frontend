import type { ReactNode } from 'react'
import type { AssemblyResource, PaymentTerms } from '@/features/quotes/domain/assembly'
import { formatDecimal, formatMoney, formatQuoteDate } from '@/features/quotes/presentation/format'
import { useI18n } from '@/shared/i18n'
import { AppTextStyles } from '@/shared/theme'
import { cn } from '@/shared/utils/cn'

export function AssemblyDetail({ assembly, currency }: { assembly: AssemblyResource; currency: string }) {
  const { t, locale } = useI18n()
  const copy = t.quotes.assembly
  const none = t.quotes.detail.none
  const factors = assembly.factors

  return (
    <section className="rounded-3xl border border-border bg-white p-5 shadow-sm sm:p-6">
      <h2 className={AppTextStyles.h3}>{copy.quoteData}</h2>
      <dl className="mt-5 grid gap-4 sm:grid-cols-2">
        <Fact label={copy.quantity} value={String(assembly.quantity)} />
        <Fact label={copy.paymentTerms} value={copy.terms[assembly.paymentTerms as PaymentTerms]} />
        <Fact label={copy.sellRate} value={formatDecimal(assembly.usdSellRate, none)} />
        <Fact label={copy.buyRate} value={formatDecimal(assembly.usdBuyRate, none)} />
        <Fact
          label={t.quotes.detail.exchangeRate}
          value={
            assembly.exchangeRateSource === 'frankfurter' && assembly.exchangeRateDate
              ? `${copy.rateFrankfurter.replace('{date}', formatQuoteDate(assembly.exchangeRateDate, locale))}${assembly.exchangeRateSource === 'frankfurter' ? '' : ''}`
              : copy.rateManual
          }
        />
        <Fact label={copy.ivaFactor} value={formatDecimal(factors.ivaFactor, none)} />
        <Fact label={copy.isrFactor} value={formatDecimal(factors.isrFactor, none)} />
        <Fact label={copy.dhlCost} value={formatMoney(factors.dhlUsd, 'USD', none)} />
        <Fact label={copy.showVatLegend} value={assembly.showVatLegend ? copy.vatLegend : none} />
      </dl>
      {assembly.showVatLegend ? <p className={cn(AppTextStyles.bodySm, 'mt-4')}>{copy.vatLegend}</p> : null}

      <Section title={copy.componentsTitle} included={assembly.components.included} excluded={copy.excluded}>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Fact label={copy.excelName} value={assembly.components.excelName ?? none} />
          <Fact label={copy.mpnCount} value={count(assembly.components.mpnCount, none)} />
          <Fact label={copy.unavailableCount} value={count(assembly.components.unavailableCount, none)} />
          <Fact label={copy.leadTime} value={assembly.components.leadTime ?? none} />
          <Fact label={copy.mouserCost} value={formatMoney(assembly.components.mouserUsd, 'USD', none)} />
          <Fact label={copy.ajComponents} value={formatDecimal(factors.ajComponents, none)} />
          <Fact label={copy.ajDigikey} value={formatDecimal(factors.ajDigikey, none)} />
          <Fact label={copy.totalUsd} value={formatMoney(assembly.components.totalUsd, 'USD', none)} />
          <Fact
            label={copy.totalInCurrency.replace('{currency}', currency)}
            value={formatMoney(assembly.components.chargedCurrency, currency, none)}
          />
          <Fact
            label={copy.perPiece.replace('{currency}', currency)}
            value={formatMoney(assembly.components.perPiece, currency, none)}
          />
        </dl>
        {assembly.components.digikey.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <caption className={cn(AppTextStyles.caption, 'mb-2 text-left')}>{copy.digikeyTitle}</caption>
              <thead className="border-b border-border text-ink-muted">
                <tr>
                  <th className="px-2 py-2 font-medium">{copy.digikeyCost}</th>
                  <th className="px-2 py-2 font-medium">{copy.digikeyTax}</th>
                  <th className="px-2 py-2 font-medium">{copy.digikeyAj}</th>
                </tr>
              </thead>
              <tbody>
                {assembly.components.digikey.map((row, index) => (
                  <tr key={`${row.digikeyUsd}-${index}`} className="border-b border-border last:border-0">
                    <td className="px-2 py-2 tabular-nums">{formatMoney(row.digikeyUsd, 'USD')}</td>
                    <td className="px-2 py-2 tabular-nums">{formatMoney(row.taxUsd, 'USD')}</td>
                    <td className="px-2 py-2 tabular-nums">{formatMoney(row.ajUsd, 'USD')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </Section>

      <Section title={copy.pcbTitle} included={assembly.pcb.included} excluded={copy.excluded}>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Fact label={copy.pcbName} value={assembly.pcb.name ?? none} />
          <Fact label={copy.layers} value={assembly.pcb.layers ?? none} />
          <Fact label={copy.size} value={assembly.pcb.size ?? none} />
          <Fact label={copy.color} value={assembly.pcb.color ?? none} />
          <Fact label={copy.leadTime} value={assembly.pcb.leadTime ?? none} />
          <Fact label={copy.imageName} value={assembly.pcb.imageFilename ?? none} />
          <Fact label={copy.purchaseCost} value={formatMoney(assembly.pcb.purchaseUsd, 'USD', none)} />
          <Fact label={copy.shippingCost} value={formatMoney(assembly.pcb.shippingUsd, 'USD', none)} />
          <Fact label={copy.ajPcb} value={formatDecimal(factors.ajPcb, none)} />
          <Fact label={copy.releaseFactor} value={formatDecimal(factors.releaseFactor, none)} />
          <Fact label={copy.totalUsd} value={formatMoney(assembly.pcb.totalUsd, 'USD', none)} />
          <Fact
            label={copy.totalInCurrency.replace('{currency}', currency)}
            value={formatMoney(assembly.pcb.chargedCurrency, currency, none)}
          />
        </dl>
      </Section>

      <Section title={copy.assemblyTitle} included excluded={copy.excluded}>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Fact label={copy.serviceName} value={assembly.assemblyService.name ?? none} />
          <Fact label={copy.layers} value={assembly.assemblyService.layers ?? none} />
          <Fact label={copy.mpn} value={count(assembly.assemblyService.mpn, none)} />
          <Fact label={copy.smt} value={count(assembly.assemblyService.smt, none)} />
          <Fact label={copy.th} value={count(assembly.assemblyService.th, none)} />
          <Fact label={copy.leadTime} value={assembly.assemblyService.leadTime ?? none} />
          <Fact label={copy.assemblyCost} value={formatMoney(assembly.assemblyService.costUsd, 'USD', none)} />
          <Fact label={copy.ajAssembly} value={formatDecimal(factors.ajAssembly, none)} />
          <Fact label={copy.assemblyAjUsd} value={formatMoney(assembly.assemblyService.ajUsd, 'USD', none)} />
          <Fact
            label={copy.totalInCurrency.replace('{currency}', currency)}
            value={formatMoney(assembly.assemblyService.chargedCurrency, currency, none)}
          />
          <Fact
            label={copy.perAssembly.replace('{currency}', currency)}
            value={formatMoney(assembly.assemblyService.perPiece, currency, none)}
          />
        </dl>
      </Section>
    </section>
  )
}

function count(value: number | null, empty: string): string {
  return value == null ? empty : String(value)
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className={AppTextStyles.caption}>{label}</dt>
      <dd className={cn(AppTextStyles.bodyMd, 'mt-1')}>{value}</dd>
    </div>
  )
}

function Section({
  title,
  included,
  excluded,
  children,
}: {
  title: string
  included: boolean
  excluded: string
  children: ReactNode
}) {
  return (
    <div className={cn('mt-6 border-t border-border pt-5', !included && 'opacity-60')}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className={AppTextStyles.h3}>{title}</h3>
        {included ? null : <span className={AppTextStyles.caption}>{excluded}</span>}
      </div>
      {children}
    </div>
  )
}
