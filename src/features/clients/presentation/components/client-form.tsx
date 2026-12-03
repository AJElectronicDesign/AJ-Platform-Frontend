import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useClientRepository } from '@/features/clients/presentation/use-client-repository'
import {
  catalogApplies,
  type ClientFormInput,
  type SatCatalog,
  type SatCatalogEntry,
} from '@/features/clients/domain/client'
import { normalizeRfc, parseRfc, type SatPersonType } from '@/features/clients/domain/rfc'
import {
  CLIENT_FIELD_ORDER,
  clientFieldId,
  focusFirstField,
} from '@/features/clients/presentation/messages'
import { AreaField, SelectField, TextField } from '@/features/clients/presentation/components/form-field'
import { StatusBanner } from '@/features/clients/presentation/components/status-banner'
import { useI18n } from '@/shared/i18n'
import { AppTextStyles } from '@/shared/theme'
import { cn } from '@/shared/utils/cn'
import { Button } from '@/shared/ui/button'
import { FilePicker } from '@/shared/ui/file-picker'

function optionsFor(
  entries: readonly SatCatalogEntry[],
  personType: SatPersonType | null,
  selected: string,
): SatCatalogEntry[] {
  return entries.filter(
    (entry) => !personType || catalogApplies(entry, personType) || entry.code === selected,
  )
}

export function ClientForm({
  initial,
  catalog,
  submitting,
  fieldErrors,
  banner,
  bannerAction,
  onSubmit,
  onCancel,
  mode = 'create',
}: {
  initial: ClientFormInput
  catalog: SatCatalog
  submitting: boolean
  fieldErrors: Record<string, string>
  banner: string | null
  bannerAction?: ReactNode
  onSubmit: (input: ClientFormInput, logo: File | null) => void
  onCancel: () => void
  mode?: 'create' | 'edit'
}) {
  const { t } = useI18n()
  const copy = t.clients.form
  const repository = useClientRepository()
  const [values, setValues] = useState(initial)
  const [logo, setLogo] = useState<File | null>(null)
  const [importing, setImporting] = useState(false)
  const [importNote, setImportNote] = useState<string | null>(null)
  const [pending, setPending] = useState<CsfChange[] | null>(null)
  const mounted = useRef(false)
  const parsedRfc = parseRfc(values.rfc)
  const personType = parsedRfc.ok ? parsedRfc.personType : null
  const regimes = optionsFor(catalog.taxRegimes, personType, values.taxRegime)
  const uses = optionsFor(catalog.cfdiUses, personType, values.cfdiUse)

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true
      return
    }

    if (!focusFirstField(CLIENT_FIELD_ORDER, fieldErrors) && banner) {
      document.getElementById('client-form-banner')?.focus()
    }
  }, [banner, fieldErrors])

  function set<K extends keyof ClientFormInput>(key: K, value: ClientFormInput[K]) {
    setValues((current) => ({ ...current, [key]: value }))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSubmit(values, logo)
  }

  async function importCertificate(file: File) {
    if (!repository) return
    setImporting(true)
    setImportNote(copy.csfReading)
    try {
      const result = await repository.importCsf(file)
      const regime = result.regimes.find((item) => item.active && item.code)?.code ?? ''
      const incoming: Partial<ClientFormInput> = {
        rfc: result.rfc,
        legalName: result.legalName,
        fiscalPostalCode: result.fiscalPostalCode,
        tradeName: result.tradeName ?? '',
        email: result.email ?? '',
        taxRegime: regime,
        street: result.address.street ?? '',
        exteriorNumber: result.address.exteriorNumber ?? '',
        interiorNumber: result.address.interiorNumber ?? '',
        colonia: result.address.colonia ?? '',
        city: result.address.city ?? '',
        state: result.address.state ?? '',
      }
      const extra = result.existingClient ? ` ${copy.csfExisting} ${result.existingClient.legalName}` : ''
      const warning = result.warnings.map((item) => item.code).join(', ')
      setImportNote(`${copy.csfDone}${extra}${warning ? ` ${warning}` : ''}`)
      if (mode === 'edit') {
        const changes = csfChanges(values, incoming, copy)
        setPending(changes)
        if (changes.length === 0) setImportNote(copy.csfNoChanges)
      } else {
        setValues((current) => ({ ...current, ...dropEmpty(incoming), currency: current.currency || 'MXN' }))
      }
    } catch {
      setImportNote(t.clients.errors.unknown)
    } finally {
      setImporting(false)
    }
  }

  return (
    <form className="space-y-6" noValidate aria-busy={submitting} onSubmit={handleSubmit}>
      {banner ? (
        <StatusBanner id="client-form-banner" action={bannerAction}>
          {banner}
        </StatusBanner>
      ) : null}

      <section className="rounded-3xl border border-dashed border-brand-200 bg-brand-50/40 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className={AppTextStyles.h3}>{copy.csfTitle}</h2>
            <p className={cn(AppTextStyles.caption, 'mt-1')}>{importNote ?? copy.csfBody}</p>
          </div>
          <FilePicker
            accept="application/pdf"
            disabled={submitting || importing}
            buttonLabel={importing ? copy.csfReading : copy.csfButton}
            onFile={(file) => void importCertificate(file)}
          />
        </div>
      </section>

      <FormSection title={copy.fiscal}>
        <TextField
          id={clientFieldId('rfc')}
          name="rfc"
          label={copy.rfc}
          hint={copy.rfcHint}
          error={fieldErrors.rfc}
          value={values.rfc}
          autoComplete="off"
          maxLength={20}
          readOnly={submitting}
          onChange={(event) => set('rfc', event.target.value)}
          onBlur={(event) => set('rfc', normalizeRfc(event.target.value))}
          required
        />
        <TextField
          id={clientFieldId('legalName')}
          name="legalName"
          label={copy.legalName}
          error={fieldErrors.legalName}
          value={values.legalName}
          maxLength={300}
          className="sm:col-span-2"
          readOnly={submitting}
          onChange={(event) => set('legalName', event.target.value)}
          required
        />
        <SelectField
          id={clientFieldId('taxRegime')}
          name="taxRegime"
          label={copy.taxRegime}
          error={fieldErrors.taxRegime}
          value={values.taxRegime}
          disabled={submitting}
          onChange={(event) => set('taxRegime', event.target.value)}
          required
        >
          <option value="">{copy.taxRegimePlaceholder}</option>
          {regimes.map((entry) => (
            <option key={entry.code} value={entry.code}>
              {entry.code} — {entry.description}
            </option>
          ))}
        </SelectField>
        <TextField
          id={clientFieldId('fiscalPostalCode')}
          name="fiscalPostalCode"
          label={copy.fiscalPostalCode}
          error={fieldErrors.fiscalPostalCode}
          value={values.fiscalPostalCode}
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={5}
          readOnly={submitting}
          onChange={(event) => set('fiscalPostalCode', event.target.value)}
          required
        />
        <SelectField
          id={clientFieldId('cfdiUse')}
          name="cfdiUse"
          label={copy.cfdiUse}
          error={fieldErrors.cfdiUse}
          value={values.cfdiUse}
          disabled={submitting}
          onChange={(event) => set('cfdiUse', event.target.value)}
          required
        >
          <option value="">{copy.cfdiUsePlaceholder}</option>
          {uses.map((entry) => (
            <option key={entry.code} value={entry.code}>
              {entry.code} — {entry.description}
            </option>
          ))}
        </SelectField>
      </FormSection>

      <FormSection title={copy.commercial}>
        <TextField
          id={clientFieldId('tradeName')}
          name="tradeName"
          label={copy.tradeName}
          error={fieldErrors.tradeName}
          value={values.tradeName}
          maxLength={200}
          readOnly={submitting}
          onChange={(event) => set('tradeName', event.target.value)}
        />
        <TextField
          id={clientFieldId('email')}
          name="email"
          type="email"
          label={copy.email}
          error={fieldErrors.email}
          value={values.email}
          autoComplete="email"
          maxLength={320}
          readOnly={submitting}
          onChange={(event) => set('email', event.target.value)}
          onBlur={(event) => set('email', event.target.value.trim().toLowerCase())}
        />
        <TextField
          id={clientFieldId('phoneCountryCode')}
          name="phoneCountryCode"
          label={copy.phoneCountryCode}
          hint={copy.phoneHint}
          error={fieldErrors.phoneCountryCode}
          value={values.phoneCountryCode}
          autoComplete="tel-country-code"
          placeholder="+52"
          maxLength={5}
          readOnly={submitting}
          onChange={(event) => set('phoneCountryCode', event.target.value.trim())}
        />
        <TextField
          id={clientFieldId('phone')}
          name="phone"
          label={copy.phone}
          error={fieldErrors.phone}
          value={values.phone}
          inputMode="numeric"
          autoComplete="tel-national"
          maxLength={15}
          readOnly={submitting}
          onChange={(event) => set('phone', event.target.value.replace(/\s+/g, ''))}
        />
        <SelectField
          id={clientFieldId('currency')}
          name="currency"
          label={copy.currency}
          error={fieldErrors.currency}
          value={values.currency}
          disabled={submitting}
          onChange={(event) => set('currency', event.target.value)}
        >
          <option value="MXN">MXN</option>
          <option value="USD">USD</option>
        </SelectField>
        <SelectField
          id={clientFieldId('paymentTermsDays')}
          name="paymentTermsDays"
          label={copy.paymentTermsDays}
          hint={copy.paymentTermsHint}
          error={fieldErrors.paymentTermsDays}
          value={values.paymentTermsDays}
          disabled={submitting}
          onChange={(event) => set('paymentTermsDays', event.target.value)}
          required
        >
          <option value="">{copy.paymentTermsPlaceholder}</option>
          <option value="30">{copy.paymentDays.d30}</option>
          <option value="60">{copy.paymentDays.d60}</option>
          <option value="90">{copy.paymentDays.d90}</option>
          <option value="120">{copy.paymentDays.d120}</option>
        </SelectField>
        <TextField
          id={clientFieldId('quotePrefix')}
          name="quotePrefix"
          label={copy.quotePrefix}
          hint={copy.quotePrefixHint}
          error={fieldErrors.quotePrefix}
          value={values.quotePrefix}
          maxLength={12}
          autoCapitalize="characters"
          className="sm:col-span-2"
          readOnly={submitting}
          onChange={(event) => set('quotePrefix', event.target.value)}
          onBlur={(event) => set('quotePrefix', event.target.value.trim().toUpperCase())}
          required
        />
        <AreaField
          id={clientFieldId('notes')}
          name="notes"
          label={copy.notes}
          error={fieldErrors.notes}
          value={values.notes}
          maxLength={2000}
          className="sm:col-span-2"
          readOnly={submitting}
          onChange={(event) => set('notes', event.target.value)}
        />
      </FormSection>

      <FormSection title={copy.address}>
        <TextField
          id={clientFieldId('address.street')}
          name="street"
          label={copy.street}
          error={fieldErrors['address.street']}
          value={values.street}
          autoComplete="address-line1"
          maxLength={200}
          className="sm:col-span-2"
          readOnly={submitting}
          onChange={(event) => set('street', event.target.value)}
        />
        <TextField
          id={clientFieldId('address.exteriorNumber')}
          name="exteriorNumber"
          label={copy.exteriorNumber}
          error={fieldErrors['address.exteriorNumber']}
          value={values.exteriorNumber}
          maxLength={30}
          readOnly={submitting}
          onChange={(event) => set('exteriorNumber', event.target.value)}
        />
        <TextField
          id={clientFieldId('address.interiorNumber')}
          name="interiorNumber"
          label={copy.interiorNumber}
          error={fieldErrors['address.interiorNumber']}
          value={values.interiorNumber}
          maxLength={30}
          readOnly={submitting}
          onChange={(event) => set('interiorNumber', event.target.value)}
        />
        <TextField
          id={clientFieldId('address.colonia')}
          name="colonia"
          label={copy.colonia}
          error={fieldErrors['address.colonia']}
          value={values.colonia}
          maxLength={120}
          readOnly={submitting}
          onChange={(event) => set('colonia', event.target.value)}
        />
        <TextField
          id={clientFieldId('address.city')}
          name="city"
          label={copy.city}
          error={fieldErrors['address.city']}
          value={values.city}
          autoComplete="address-level2"
          maxLength={120}
          readOnly={submitting}
          onChange={(event) => set('city', event.target.value)}
        />
        <TextField
          id={clientFieldId('address.state')}
          name="state"
          label={copy.state}
          error={fieldErrors['address.state']}
          value={values.state}
          autoComplete="address-level1"
          maxLength={120}
          readOnly={submitting}
          onChange={(event) => set('state', event.target.value)}
        />
        <TextField
          id={clientFieldId('address.country')}
          name="country"
          label={copy.country}
          error={fieldErrors['address.country']}
          value={values.country}
          autoComplete="country"
          maxLength={2}
          readOnly={submitting}
          onChange={(event) => set('country', event.target.value)}
          onBlur={(event) => set('country', event.target.value.trim().toUpperCase())}
          required
        />
        <TextField
          id={clientFieldId('address.postalCode')}
          name="postalCode"
          label={copy.postalCode}
          error={fieldErrors['address.postalCode']}
          value={values.postalCode}
          autoComplete="postal-code"
          maxLength={10}
          readOnly={submitting}
          onChange={(event) => set('postalCode', event.target.value)}
        />
      </FormSection>

      <section className="rounded-3xl border border-border bg-white p-5 shadow-sm sm:p-6">
        <h2 className={AppTextStyles.h3}>{copy.logoTitle}</h2>
        <p className={cn(AppTextStyles.caption, 'mt-2')}>{copy.logoHint}</p>
        <div className="mt-4 flex items-center gap-3">
          <span className="inline-flex h-16 w-16 items-center justify-center rounded-2xl border border-dashed border-border text-xs text-ink-muted">
            {logo ? logo.name.slice(0, 8) : copy.logoEmpty}
          </span>
          <FilePicker
            accept="image/png,image/jpeg,image/webp"
            fileName={logo?.name}
            disabled={submitting}
            buttonLabel={copy.logoChoose}
            onFile={setLogo}
          />
        </div>
      </section>

      {pending ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" role="dialog" aria-modal="true" aria-labelledby="csf-compare-title">
          <div className="max-h-[80vh] w-full max-w-2xl overflow-auto rounded-3xl bg-white p-6 text-ink shadow-sm">
            <h2 id="csf-compare-title" className={AppTextStyles.h3}>{copy.csfCompareTitle}</h2>
            <p className={cn(AppTextStyles.caption, 'mt-2')}>{copy.csfCompareBody}</p>
            {pending.length === 0 ? (
              <p className="mt-4 text-sm">{copy.csfNoChanges}</p>
            ) : (
              <table className="mt-4 w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-ink-muted">
                    <th className="py-2" />
                    <th>{copy.csfField}</th>
                    <th>{copy.csfCurrent}</th>
                    <th>{copy.csfCertificate}</th>
                  </tr>
                </thead>
                <tbody>
                  {pending.map((change) => (
                    <tr key={change.key} className="border-b border-border align-top">
                      <td className="py-2">
                        <input
                          type="checkbox"
                          checked={change.checked}
                          onChange={(event) =>
                            setPending((current) =>
                              current?.map((item) => (item.key === change.key ? { ...item, checked: event.target.checked } : item)) ?? null,
                            )
                          }
                        />
                      </td>
                      <td className="py-2">{change.label}</td>
                      <td className="py-2">{change.current || '—'}</td>
                      <td className="py-2">{change.next}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setPending(null)}>{copy.cancel}</Button>
              <Button
                type="button"
                disabled={!pending.some((item) => item.checked)}
                onClick={() => {
                  const selected = Object.fromEntries(pending.filter((item) => item.checked).map((item) => [item.key, item.next]))
                  setValues((current) => ({ ...current, ...selected }))
                  setPending(null)
                }}
              >
                {copy.csfApply.replace('{count}', String(pending.filter((item) => item.checked).length))}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={submitting}>
          {submitting ? copy.saving : copy.save}
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel} disabled={submitting}>
          {copy.cancel}
        </Button>
      </div>
    </form>
  )
}

type CsfKey = 'rfc' | 'legalName' | 'fiscalPostalCode' | 'tradeName' | 'email' | 'taxRegime' | 'street' | 'exteriorNumber' | 'interiorNumber' | 'colonia' | 'city' | 'state'

interface CsfChange {
  key: CsfKey
  label: string
  current: string
  next: string
  checked: boolean
}

function dropEmpty(incoming: Partial<ClientFormInput>): Partial<ClientFormInput> {
  return Object.fromEntries(Object.entries(incoming).filter(([, value]) => value != null && value !== ''))
}

function csfChanges(
  current: ClientFormInput,
  incoming: Partial<ClientFormInput>,
  copy: { rfc: string; legalName: string; fiscalPostalCode: string; tradeName: string; email: string; taxRegime: string; street: string; exteriorNumber: string; interiorNumber: string; colonia: string; city: string; state: string },
): CsfChange[] {
  const labels: Record<CsfKey, string> = {
    rfc: copy.rfc,
    legalName: copy.legalName,
    fiscalPostalCode: copy.fiscalPostalCode,
    tradeName: copy.tradeName,
    email: copy.email,
    taxRegime: copy.taxRegime,
    street: copy.street,
    exteriorNumber: copy.exteriorNumber,
    interiorNumber: copy.interiorNumber,
    colonia: copy.colonia,
    city: copy.city,
    state: copy.state,
  }
  return (Object.keys(labels) as CsfKey[]).flatMap((key) => {
    const next = incoming[key]?.trim() ?? ''
    if (!next || next === current[key].trim()) return []
    return [{ key, label: labels[key], current: current[key], next, checked: true }]
  })
}

function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-border bg-white p-5 shadow-sm sm:p-6">
      <h2 className={AppTextStyles.h3}>{title}</h2>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  )
}
