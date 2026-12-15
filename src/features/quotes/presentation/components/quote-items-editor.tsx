import { QUOTE_MAX_ITEMS, type QuoteLineForm } from '@/features/quotes/domain/quote'
import { formatMoney } from '@/features/quotes/presentation/format'
import { quoteFieldId } from '@/features/quotes/presentation/messages'
import { useI18n } from '@/shared/i18n'
import { MoneyLinesEditor, type MoneyLine } from '@/shared/ui/money-lines-editor'

export function QuoteItemsEditor({
  items,
  currency,
  lineTotals,
  errors,
  disabled,
  title,
  intro,
  onChange,
}: {
  items: QuoteLineForm[]
  currency: string
  lineTotals: readonly (string | null)[]
  errors: Record<string, string>
  disabled?: boolean
  title?: string
  intro?: string
  onChange: (items: QuoteLineForm[]) => void
}) {
  const { t } = useI18n()
  const copy = t.quotes.form

  return (
    <MoneyLinesEditor
      variant="quote"
      items={items}
      currency={currency}
      lineTotals={lineTotals.map((total) => formatMoney(total, currency, t.quotes.detail.none))}
      errors={errors}
      disabled={disabled}
      title={title ?? copy.items}
      intro={intro}
      emptyLabel={t.quotes.detail.itemsEmpty}
      addLabel={copy.addItem}
      maxItems={QUOTE_MAX_ITEMS}
      fieldId={quoteFieldId}
      labels={{
        item: '',
        description: copy.description,
        quantity: copy.quantity,
        unitPrice: copy.unitPrice,
        lineTotal: copy.lineTotal,
        moveUp: copy.moveUp,
        moveDown: copy.moveDown,
        remove: copy.removeItem,
      }}
      onChange={(next: MoneyLine[]) => onChange(next)}
    />
  )
}
