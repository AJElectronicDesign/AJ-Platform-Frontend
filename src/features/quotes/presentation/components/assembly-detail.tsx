import type { AssemblyResource } from '@/features/quotes/domain/assembly'
import { captureCopy } from '@/features/quotes/presentation/capture-copy'
import { formatCapturedMoney, formatDecimal, formatMoney, formatQuoteDate } from '@/features/quotes/presentation/format'
import { useI18n } from '@/shared/i18n'
import { AppTextStyles } from '@/shared/theme'
import { cn } from '@/shared/utils/cn'

export function AssemblyDetail({ assembly, currency }: { assembly: AssemblyResource; currency: string }) {
  const { t, locale } = useI18n()
  const copy = captureCopy(t.quotes.assembly, assembly.captureCurrency)
  const none = t.quotes.detail.none

  return (
    <section className="rounded-3xl border border-border bg-white p-5 shadow-sm sm:p-6">
      <h2 className={AppTextStyles.h3}>{copy.quoteData}</h2>
      <dl className="mt-4 grid gap-4 sm:grid-cols-2">
        <Fact label={copy.issuedOn} value={formatQuoteDate(assembly.issuedOn, locale, none)} />
        <Fact label={copy.quantity} value={String(assembly.quantity)} />
        <Fact label={copy.paymentTerms} value={copy.terms[assembly.paymentTerms]} />
        <Fact label={copy.captureCurrency} value={assembly.captureCurrency} />
        <Fact label={copy.sellRate} value={formatDecimal(assembly.usdSellRate, none)} />
        <Fact label={copy.buyRate} value={formatDecimal(assembly.usdBuyRate, none)} />
        <Fact label={copy.addVat} value={assembly.addVat ? copy.ivaLocked : none} />
        <Fact label={copy.ivaFactor} value={formatDecimal(assembly.ivaFactor, none)} />
      </dl>
      <div className="mt-6 space-y-6">
        {assembly.cards.map((card) => (
          <article key={card.id} className="border-t border-border pt-4">
            <h3 className={AppTextStyles.h3}>{card.name}</h3>
            <dl className="mt-3 grid gap-3 sm:grid-cols-2">
              {card.includeComponents ? (
                <>
                  <Fact label={copy.mouserCost} value={formatCapturedMoney(card.components.mouserUsd, assembly.captureCurrency, none)} />
                  <Fact label={copy.totalInCurrency.replace('{currency}', currency)} value={formatMoney(card.components.chargedCurrency, currency, none)} />
                </>
              ) : null}
              {card.includePcb ? (
                <>
                  <Fact label={copy.purchaseCost} value={formatCapturedMoney(card.pcb.purchaseUsd, assembly.captureCurrency, none)} />
                  <Fact label={copy.shippingCost} value={formatCapturedMoney(card.pcb.shippingUsd, assembly.captureCurrency, none)} />
                  <Fact label={copy.pcbTitle} value={formatMoney(card.pcb.chargedCurrency, currency, none)} />
                </>
              ) : null}
              {card.includeAssembly ? (
                <>
                  <Fact label={copy.assemblyCost} value={formatCapturedMoney(card.assemblyService.costUsd, assembly.captureCurrency, none)} />
                  <Fact label={copy.assemblyTitle} value={formatMoney(card.assemblyService.chargedCurrency, currency, none)} />
                </>
              ) : null}
            </dl>
          </article>
        ))}
      </div>
    </section>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className={AppTextStyles.caption}>{label}</dt>
      <dd className={cn(AppTextStyles.bodyMd, 'mt-1')}>{value}</dd>
    </div>
  )
}
