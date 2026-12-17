import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type { Client, Currency } from '@/features/clients/domain/client'
import type { ClientRepository } from '@/features/clients/domain/client-repository'
import { StatusBanner } from '@/features/clients/presentation/components/status-banner'
import { useClientRepository } from '@/features/clients/presentation/use-client-repository'
import {
  CURRENCIES,
  clientName,
  currentYearMonth,
  isPaymentAmount,
  monthOptions,
  type ReceivableDetail,
} from '@/features/receivables/domain/receivable'
import type { ReceivableRepository } from '@/features/receivables/domain/receivable-repository'
import { useI18n } from '@/shared/i18n'
import { AppTextStyles } from '@/shared/theme'
import { Button } from '@/shared/ui/button'
import { Dialog } from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'
import { Select } from '@/shared/ui/select'
import { cn } from '@/shared/utils/cn'

interface FieldErrors {
  clientId?: string
  reference?: string
  total?: string
  paymentTermsDays?: string
  invoiceNumber?: string
  paymentComplement?: string
}

export function AddManualReceivableDialog({
  open,
  repository,
  clientRepository: injectedClientRepository,
  onClose,
  onCreated,
}: {
  open: boolean
  repository: ReceivableRepository
  clientRepository?: ClientRepository | null
  onClose: () => void
  onCreated: (detail: ReceivableDetail) => void
}) {
  const { t } = useI18n()
  const copy = t.receivables
  const modal = copy.createModal
  const defaultClientRepo = useClientRepository()
  const clientRepo = injectedClientRepository !== undefined ? injectedClientRepository : defaultClientRepo

  const [clients, setClients] = useState<Client[]>([])
  const [clientsState, setClientsState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [clientId, setClientId] = useState('')
  const [reference, setReference] = useState('')
  const [currency, setCurrency] = useState<Currency>('MXN')
  const [total, setTotal] = useState('')
  const [invoiceMonth, setInvoiceMonth] = useState(() => currentYearMonth())
  const [terms, setTerms] = useState('')
  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [paymentComplement, setPaymentComplement] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [banner, setBanner] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const months = useMemo(() => monthOptions(copy.months), [copy.months])

  useEffect(() => {
    if (!open || !clientRepo) return
    const controller = new AbortController()
    setClientsState('loading')
    clientRepo
      .list({ active: 'true', page: 1, pageSize: 100 }, { signal: controller.signal })
      .then((res) => {
        setClients(res.items)
        setClientsState('ready')
      })
      .catch(() => {
        if (!controller.signal.aborted) setClientsState('error')
      })
    return () => controller.abort()
  }, [open, clientRepo])

  function handleClientChange(nextId: string) {
    setClientId(nextId)
    setErrors((current) => ({ ...current, clientId: undefined }))
    const found = clients.find((client) => client.id === nextId)
    if (found) {
      setCurrency(found.currency)
      setTerms(found.paymentTermsDays != null ? String(found.paymentTermsDays) : '')
    }
  }

  function validate(): FieldErrors {
    const found: FieldErrors = {}
    if (!clientId) found.clientId = modal.errors.client
    const refTrim = reference.trim()
    if (!refTrim) found.reference = modal.errors.reference
    else if (refTrim.length > 120) found.reference = modal.errors.referenceTooLong
    if (!isPaymentAmount(total)) found.total = modal.errors.total
    const termsTrim = terms.trim()
    if (termsTrim !== '') {
      if (!/^\d+$/.test(termsTrim)) {
        found.paymentTermsDays = modal.errors.terms
      } else {
        const parsed = Number(termsTrim)
        if (!Number.isInteger(parsed) || parsed < 0 || parsed > 365) {
          found.paymentTermsDays = modal.errors.terms
        }
      }
    }
    if (invoiceNumber.trim().length > 80) found.invoiceNumber = modal.errors.tooLong
    if (paymentComplement.trim().length > 80) found.paymentComplement = modal.errors.tooLong
    return found
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    setBanner(null)
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setSaving(true)
    try {
      const termsTrim = terms.trim()
      const created = await repository.createManual({
        clientId,
        reference: reference.trim(),
        currency,
        total: total.trim(),
        invoiceMonth,
        paymentTermsDays: termsTrim === '' ? null : Number(termsTrim),
        invoiceNumber: invoiceNumber.trim() || null,
        paymentComplement: paymentComplement.trim() || null,
      })
      onCreated(created)
    } catch {
      setSaving(false)
      setBanner(modal.errors.generic)
    }
  }

  return (
    <Dialog open={open} title={modal.title} closeLabel={modal.close} onClose={onClose}>
      <form className="space-y-5" onSubmit={submit} noValidate>
        {banner ? <StatusBanner>{banner}</StatusBanner> : null}
        {clientsState === 'error' ? <StatusBanner>{modal.clientsError}</StatusBanner> : null}

        <label className="block space-y-2" htmlFor="manual-debt-client">
          <span className={AppTextStyles.label}>{modal.client}</span>
          <Select
            id="manual-debt-client"
            value={clientId}
            disabled={clientsState === 'loading'}
            aria-invalid={errors.clientId ? true : undefined}
            onChange={(event) => handleClientChange(event.target.value)}
          >
            <option value="">{clientsState === 'loading' ? modal.loadingClients : modal.clientPlaceholder}</option>
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {clientName(client)}
              </option>
            ))}
          </Select>
          {errors.clientId ? <p className="text-xs font-medium text-red-700">{errors.clientId}</p> : null}
        </label>

        <label className="block space-y-2" htmlFor="manual-debt-reference">
          <span className={AppTextStyles.label}>{modal.reference}</span>
          <Input
            id="manual-debt-reference"
            value={reference}
            maxLength={120}
            placeholder={modal.referencePlaceholder}
            aria-invalid={errors.reference ? true : undefined}
            onChange={(event) => {
              setReference(event.target.value)
              setErrors((current) => ({ ...current, reference: undefined }))
            }}
          />
          {errors.reference ? <p className="text-xs font-medium text-red-700">{errors.reference}</p> : null}
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-2" htmlFor="manual-debt-currency">
            <span className={AppTextStyles.label}>{modal.currency}</span>
            <Select
              id="manual-debt-currency"
              value={currency}
              onChange={(event) => setCurrency(event.target.value as Currency)}
            >
              {CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </Select>
          </label>

          <div className="space-y-2">
            <label className={cn(AppTextStyles.label, 'block')} htmlFor="manual-debt-total">
              {modal.total}
            </label>
            <div className="relative">
              <Input
                id="manual-debt-total"
                inputMode="decimal"
                className="pr-14 text-right tabular-nums"
                value={total}
                aria-invalid={errors.total ? true : undefined}
                onChange={(event) => {
                  setTotal(event.target.value)
                  setErrors((current) => ({ ...current, total: undefined }))
                }}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-xs text-ink-muted"
              >
                {currency}
              </span>
            </div>
            {errors.total ? <p className="text-xs font-medium text-red-700">{errors.total}</p> : null}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-2" htmlFor="manual-debt-month">
            <span className={AppTextStyles.label}>{modal.invoiceMonth}</span>
            <Select
              id="manual-debt-month"
              value={invoiceMonth}
              onChange={(event) => setInvoiceMonth(event.target.value)}
            >
              {months.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </label>

          <label className="block space-y-2" htmlFor="manual-debt-terms">
            <span className={AppTextStyles.label}>{modal.terms}</span>
            <Input
              id="manual-debt-terms"
              inputMode="numeric"
              className="text-right tabular-nums"
              value={terms}
              aria-invalid={errors.paymentTermsDays ? true : undefined}
              onChange={(event) => {
                setTerms(event.target.value)
                setErrors((current) => ({ ...current, paymentTermsDays: undefined }))
              }}
            />
            {errors.paymentTermsDays ? (
              <p className="text-xs font-medium text-red-700">{errors.paymentTermsDays}</p>
            ) : null}
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-2" htmlFor="manual-debt-invoice">
            <span className={AppTextStyles.label}>
              {modal.invoice} <span className="font-normal text-ink-subtle">{modal.optional}</span>
            </span>
            <Input
              id="manual-debt-invoice"
              value={invoiceNumber}
              maxLength={80}
              autoComplete="off"
              aria-invalid={errors.invoiceNumber ? true : undefined}
              onChange={(event) => setInvoiceNumber(event.target.value)}
            />
            {errors.invoiceNumber ? <p className="text-xs font-medium text-red-700">{errors.invoiceNumber}</p> : null}
          </label>

          <label className="block space-y-2" htmlFor="manual-debt-complement">
            <span className={AppTextStyles.label}>
              {modal.complement} <span className="font-normal text-ink-subtle">{modal.optional}</span>
            </span>
            <Input
              id="manual-debt-complement"
              value={paymentComplement}
              maxLength={80}
              autoComplete="off"
              aria-invalid={errors.paymentComplement ? true : undefined}
              onChange={(event) => setPaymentComplement(event.target.value)}
            />
            {errors.paymentComplement ? (
              <p className="text-xs font-medium text-red-700">{errors.paymentComplement}</p>
            ) : null}
          </label>
        </div>

        <div className={cn('flex justify-end gap-3 pt-1')}>
          <Button type="button" variant="secondary" onClick={onClose}>
            {modal.cancel}
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? modal.saving : modal.save}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
