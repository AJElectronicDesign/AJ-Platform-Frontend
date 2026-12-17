import type { ReactNode } from 'react'
import { AppColorClasses, AppTextStyles } from '@/shared/theme'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { cn } from '@/shared/utils/cn'

export interface MoneyLine {
  key: string
  description: string
  quantity: string
  unitPrice: string
}

export function MoneyLinesEditor({
  items,
  currency,
  lineTotals,
  errors,
  disabled,
  title,
  intro,
  emptyLabel,
  addLabel,
  maxItems,
  variant,
  labels,
  fieldId,
  wholeQuantity = false,
  iconActions = false,
  onChange,
}: {
  items: MoneyLine[]
  currency: string
  lineTotals: readonly (string | null)[]
  errors: Record<string, string>
  disabled?: boolean
  title: string
  intro?: string
  emptyLabel: string
  addLabel: string
  maxItems: number
  variant: 'quote' | 'certificate'
  labels: {
    item: string
    description: string
    quantity: string
    unitPrice: string
    lineTotal: string
    moveUp: string
    moveDown: string
    remove: string
  }
  fieldId: (path: string) => string
  /** Pieces: whole numbers only (step 1). */
  wholeQuantity?: boolean
  /** Move and remove as icon buttons. */
  iconActions?: boolean
  onChange: (items: MoneyLine[]) => void
}) {
  const itemsError = errors.items
  const certificate = variant === 'certificate'

  function update(index: number, patch: Partial<MoneyLine>) {
    onChange(items.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)))
  }

  function move(index: number, direction: -1 | 1) {
    const nextIndex = index + direction
    const current = items[index]
    const swap = items[nextIndex]
    if (!current || !swap || nextIndex < 0 || nextIndex >= items.length) return
    const next = items.slice()
    next[index] = swap
    next[nextIndex] = current
    onChange(next)
  }

  return (
    <section className="rounded-3xl border border-border bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className={AppTextStyles.h3}>{title}</h2>
          {intro ? <p className={cn(AppTextStyles.caption, 'mt-1')}>{intro}</p> : null}
        </div>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={disabled || items.length >= maxItems}
          onClick={() =>
            onChange([...items, { key: crypto.randomUUID(), description: '', quantity: '', unitPrice: '' }])
          }
        >
          {addLabel}
        </Button>
      </div>
      {itemsError ? (
        <p id={fieldId('items')} tabIndex={-1} className={cn('mt-3', AppTextStyles.caption, AppColorClasses.text.danger)}>
          {itemsError}
        </p>
      ) : null}
      {items.length === 0 ? (
        <p className={cn(AppTextStyles.bodySm, 'mt-4')}>{emptyLabel}</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <caption className="sr-only">{title}</caption>
            <thead className="border-b border-border text-ink-muted">
              <tr>
                {certificate ? (
                  <th scope="col" className="w-14 px-2 py-2 text-center font-medium">
                    {labels.item}
                  </th>
                ) : null}
                {certificate ? null : <th scope="col" className="px-2 py-2 font-medium">{labels.description}</th>}
                <th scope="col" className={cn(wholeQuantity ? 'w-24' : 'w-32', 'px-2 py-2 font-medium')}>{labels.quantity}</th>
                {certificate ? <th scope="col" className="min-w-56 px-2 py-2 font-medium">{labels.description}</th> : null}
                <th scope="col" className={cn(iconActions ? 'w-32' : 'w-36', 'px-2 py-2 font-medium')}>{`${labels.unitPrice} (${currency})`}</th>
                <th scope="col" className={cn(iconActions ? 'w-32' : 'w-36', 'px-2 py-2 font-medium')}>{`${labels.lineTotal} (${currency})`}</th>
                <th
                  scope="col"
                  className={cn(
                    'px-2 py-2 font-medium',
                    iconActions ? 'sticky right-0 w-32 min-w-32 bg-white' : 'w-40',
                  )}
                >
                  <span className="sr-only">{title}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => {
                const descriptionError = errors[`items.${index}.description`] ?? errors[`lines.${index}.description`]
                const quantityError = errors[`items.${index}.quantity`] ?? errors[`lines.${index}.quantity`]
                const priceError = errors[`items.${index}.unitPrice`] ?? errors[`lines.${index}.unitPrice`]
                const descriptionPath = certificate ? `lines.${index}.description` : `items.${index}.description`
                const quantityPath = certificate ? `lines.${index}.quantity` : `items.${index}.quantity`
                const pricePath = certificate ? `lines.${index}.unitPrice` : `items.${index}.unitPrice`

                return (
                  <tr key={item.key} className="border-b border-border align-top last:border-0">
                    {certificate ? (
                      <td className="w-14 px-2 py-3 text-center font-medium text-ink">{index + 1}</td>
                    ) : null}
                    {certificate ? null : (
                      <DescriptionCell
                        id={fieldId(descriptionPath)}
                        value={item.description}
                        disabled={disabled}
                        error={descriptionError}
                        onChange={(description) => update(index, { description })}
                      />
                    )}
                    <td className="px-2 py-3">
                      <Input
                        id={fieldId(quantityPath)}
                        {...(wholeQuantity
                          ? { type: 'number', inputMode: 'numeric' as const, step: 1, min: 1 }
                          : { inputMode: 'decimal' as const })}
                        value={item.quantity}
                        disabled={disabled}
                        aria-invalid={Boolean(quantityError)}
                        onChange={(event) => update(index, { quantity: event.target.value })}
                      />
                      {quantityError ? <FieldError message={quantityError} /> : null}
                    </td>
                    {certificate ? (
                      <DescriptionCell
                        id={fieldId(descriptionPath)}
                        value={item.description}
                        disabled={disabled}
                        error={descriptionError}
                        onChange={(description) => update(index, { description })}
                      />
                    ) : null}
                    <td className="px-2 py-3">
                      <Input
                        id={fieldId(pricePath)}
                        inputMode="decimal"
                        value={item.unitPrice}
                        disabled={disabled}
                        aria-invalid={Boolean(priceError)}
                        onChange={(event) => update(index, { unitPrice: event.target.value })}
                      />
                      {priceError ? <FieldError message={priceError} /> : null}
                    </td>
                    <td className="px-2 py-3 pt-5 font-medium text-ink">{lineTotals[index] ?? '—'}</td>
                    <td className={cn('px-2 py-3', iconActions && 'sticky right-0 w-32 min-w-32 bg-white')}>
                      {iconActions ? (
                        <div className="flex items-center gap-1 whitespace-nowrap">
                          <IconButton label={labels.moveUp} disabled={disabled || index === 0} onClick={() => move(index, -1)}>
                            <path d="M12 19V5M5 12l7-7 7 7" />
                          </IconButton>
                          <IconButton
                            label={labels.moveDown}
                            disabled={disabled || index === items.length - 1}
                            onClick={() => move(index, 1)}
                          >
                            <path d="M12 5v14M19 12l-7 7-7-7" />
                          </IconButton>
                          <IconButton
                            label={labels.remove}
                            tone="danger"
                            disabled={disabled}
                            onClick={() => onChange(items.filter((line) => line.key !== item.key))}
                          >
                            <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6" />
                          </IconButton>
                        </div>
                      ) : (
                      <div className="flex flex-wrap gap-1">
                        <Button type="button" size="sm" variant="ghost" disabled={disabled || index === 0} onClick={() => move(index, -1)}>
                          {labels.moveUp}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={disabled || index === items.length - 1}
                          onClick={() => move(index, 1)}
                        >
                          {labels.moveDown}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={disabled}
                          onClick={() => onChange(items.filter((line) => line.key !== item.key))}
                        >
                          {labels.remove}
                        </Button>
                      </div>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function IconButton({
  label,
  disabled,
  tone = 'default',
  onClick,
  children,
}: {
  label: string
  disabled?: boolean
  tone?: 'default' | 'danger'
  onClick: () => void
  children: ReactNode
}) {
  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      aria-label={label}
      title={label}
      disabled={disabled}
      className={cn(
        'size-9 shrink-0 px-0',
        tone === 'danger' ? 'text-red-600 hover:bg-red-50 hover:text-red-700' : 'text-ink hover:text-brand-700',
      )}
      onClick={onClick}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="size-5"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {children}
      </svg>
    </Button>
  )
}

function DescriptionCell({
  id,
  value,
  disabled,
  error,
  onChange,
}: {
  id: string
  value: string
  disabled?: boolean
  error?: string
  onChange: (value: string) => void
}) {
  return (
    <td className="px-2 py-3">
      <Input
        id={id}
        value={value}
        maxLength={500}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        onChange={(event) => onChange(event.target.value)}
      />
      {error ? <FieldError message={error} /> : null}
    </td>
  )
}

function FieldError({ message }: { message: string }) {
  return <p className={cn('mt-1', AppTextStyles.caption, AppColorClasses.text.danger)}>{message}</p>
}
