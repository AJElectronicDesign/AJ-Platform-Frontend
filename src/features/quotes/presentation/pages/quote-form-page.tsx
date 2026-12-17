import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { mapQuoteError, type MappedQuoteError } from '@/features/quotes/domain/map-quote-error'
import { LINE_IMAGE_MAX_BYTES } from '@/features/quotes/domain/line-quote'
import type { QuoteRepository } from '@/features/quotes/domain/quote-repository'
import {
  emptyQuoteForm,
  quoteToForm,
  type QuoteDetail,
  type QuoteFormValues,
} from '@/features/quotes/domain/quote'
import { parseCreateQuote, parsePatchQuote } from '@/features/quotes/domain/validation'
import type { PickedClient } from '@/features/quotes/presentation/components/client-picker'
import { QuoteForm } from '@/features/quotes/presentation/components/quote-form'
import { StatusBanner } from '@/features/clients/presentation/components/status-banner'
import {
  focusFirstQuoteField,
  issuesToFieldErrors,
  mappedToFieldErrors,
  quoteBannerMessage,
} from '@/features/quotes/presentation/messages'
import { QuotesPage } from '@/features/quotes/presentation/quotes-page'
import { useQuoteRepository } from '@/features/quotes/presentation/use-quote-repository'
import { appQuoteEditPath, appQuotePath, appQuotePreviewPath, paths } from '@/shared/constants/paths'
import { ApiError } from '@/shared/infrastructure/http/api-error'
import type { QuotesCatalog } from '@/shared/i18n/types'

function opensQuotePreview(type: string): boolean {
  return type === 'assemblies' || type === 'projects' || type === 'services_material'
}

function imageCodeMessage(copy: QuotesCatalog, error: unknown): string {
  if (error instanceof ApiError) {
    const code = error.details.find((detail) => detail.code)?.code ?? error.code
    if (code && Object.prototype.hasOwnProperty.call(copy.detailCodes, code)) {
      return copy.detailCodes[code as keyof QuotesCatalog['detailCodes']]
    }
  }
  return copy.detailCodes.UNKNOWN_DETAIL
}

const ASSEMBLY_IMAGE_KEY = 'assembly-image'

function imageFileIssue(file: File, copy: QuotesCatalog): string | null {
  const allowed = file.type === 'image/png' || file.type === 'image/jpeg' || file.type === 'image/jpg'
  if (!allowed) return copy.detailCodes.LINE_IMAGE_TYPE
  if (file.size > LINE_IMAGE_MAX_BYTES) return copy.detailCodes.LINE_IMAGE_TOO_LARGE
  return null
}

function localImageErrors(
  input: QuoteFormValues,
  files: ReadonlyMap<string, File>,
  copy: QuotesCatalog,
): Record<string, string> {
  const errors: Record<string, string> = {}
  input.items.forEach((item, index) => {
    const file = files.get(item.key)
    if (!file) return
    if (input.type !== 'services_material') {
      errors[`items.${index}.image`] = copy.detailCodes.LINE_IMAGE_NOT_ALLOWED
      return
    }
    const issue = imageFileIssue(file, copy)
    if (issue) errors[`items.${index}.image`] = issue
  })
  const assemblyFile = files.get(ASSEMBLY_IMAGE_KEY)
  if (assemblyFile) {
    if (input.type !== 'assemblies') errors['assembly.image'] = copy.detailCodes.LINE_IMAGE_NOT_ALLOWED
    else {
      const issue = imageFileIssue(assemblyFile, copy)
      if (issue) errors['assembly.image'] = issue
    }
  }
  return errors
}

function imageIsMissing(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.code.endsWith('_NOT_FOUND') || error.code === 'NOT_FOUND')
}

async function uploadLineFiles(
  repository: QuoteRepository,
  quote: { id: string; lineQuote: { lines: { id: string | null }[] } | null },
  input: QuoteFormValues,
  files: ReadonlyMap<string, File>,
  copy: QuotesCatalog,
): Promise<Record<string, string>> {
  const errors: Record<string, string> = {}
  if (input.type !== 'services_material') return errors
  const sent = input.items
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => line.description.trim() || line.quantity.trim() || line.unitPrice.trim())
  const saved = quote.lineQuote?.lines ?? []
  await Promise.all(
    sent.map(async ({ line, index }, position) => {
      const file = files.get(line.key)
      const lineId = saved[position]?.id
      if (!lineId) return
      try {
        if (file) await repository.uploadLineImage(quote.id, lineId, file)
        else if (line.imageCleared) await repository.deleteLineImage(quote.id, lineId)
      } catch (error) {
        if (imageIsMissing(error)) return
        errors[`items.${index}.image`] = imageCodeMessage(copy, error)
      }
    }),
  )
  return errors
}

async function syncAssemblyImage(
  repository: QuoteRepository,
  quoteId: string,
  input: QuoteFormValues,
  files: ReadonlyMap<string, File>,
  copy: QuotesCatalog,
): Promise<Record<string, string>> {
  if (input.type !== 'assemblies') return {}
  const file = files.get(ASSEMBLY_IMAGE_KEY)
  try {
    if (file) await repository.uploadAssemblyImage(quoteId, file)
    else if (input.assemblyImageCleared) await repository.deleteAssemblyImage(quoteId)
  } catch (error) {
    if (imageIsMissing(error)) return {}
    return { 'assembly.image': imageCodeMessage(copy, error) }
  }
  return {}
}

async function uploadPcbFiles(
  repository: QuoteRepository,
  quote: { id: string; assembly: { cards: { id: string }[] } | null },
  input: QuoteFormValues,
  files: ReadonlyMap<string, File>,
): Promise<void> {
  const saved = quote.assembly?.cards ?? []
  await Promise.all(
    input.assembly.cards.map(async (card, index) => {
      const file = files.get(card.key)
      const cardId = saved[index]?.id
      if (!file || !cardId) return
      await repository.uploadPcbImage(quote.id, cardId, file)
    }),
  )
}
import { useI18n } from '@/shared/i18n'
import { AppTextStyles } from '@/shared/theme'
import { Button } from '@/shared/ui/button'
import { cn } from '@/shared/utils/cn'

export function QuoteFormPage({ mode }: { mode: 'create' | 'edit' }) {
  const { t } = useI18n()
  const copy = t.quotes.form
  const navigate = useNavigate()
  const location = useLocation()
  const seeded = (location.state ?? null) as { fieldErrors?: Record<string, string>; banner?: string } | null
  const params = useParams()
  const [searchParams] = useSearchParams()
  const quoteId = params.quoteId ?? ''
  const presetClientId = mode === 'create' ? (searchParams.get('clientId') ?? '') : ''
  const repository = useQuoteRepository()
  const [quote, setQuote] = useState<QuoteDetail | null>(null)
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>(mode === 'create' ? 'ready' : 'loading')
  const [loadMessage, setLoadMessage] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [formKey, setFormKey] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>(seeded?.fieldErrors ?? {})
  const [banner, setBanner] = useState<string | null>(seeded?.banner ?? null)
  const [versionConflict, setVersionConflict] = useState(false)
  const [previewSaved, setPreviewSaved] = useState(false)

  // A saved preview is rebuilt when the calculator is saved.
  useEffect(() => {
    if (mode !== 'edit' || !quote || quote.status !== 'draft' || (!quote.assembly && !quote.lineQuote)) {
      setPreviewSaved(false)
      return
    }
    const controller = new AbortController()
    repository
      .getPreview(quote.id, 'es', { signal: controller.signal })
      .then((preview) => {
        if (!controller.signal.aborted) setPreviewSaved(preview.persisted)
      })
      .catch(() => {
        if (!controller.signal.aborted) setPreviewSaved(false)
      })
    return () => controller.abort()
  }, [mode, quote, repository])

  useEffect(() => {
    if (mode !== 'edit') {
      return
    }

    const controller = new AbortController()

    void repository
      .get(quoteId, { signal: controller.signal })
      .then((next) => {
        if (controller.signal.aborted) {
          return
        }

        setQuote(next)
        setLoadMessage(null)
        setLoadState('ready')
      })
      .catch((error: unknown) => {
        const mapped = mapQuoteError(error)

        if (mapped.aborted) {
          return
        }

        setLoadMessage(quoteBannerMessage(t.quotes, mapped))
        setLoadState('error')
      })

    return () => controller.abort()
  }, [attempt, mode, quoteId, repository, t.quotes])

  async function reloadQuote() {
    if (mode !== 'edit') {
      return
    }

    try {
      const fresh = await repository.get(quoteId)
      setQuote(fresh)
      setFormKey((value) => value + 1)
      setFieldErrors({})
      setBanner(null)
      setVersionConflict(false)
    } catch (error) {
      const mapped = mapQuoteError(error)
      setBanner(quoteBannerMessage(t.quotes, mapped))
      setVersionConflict(mapped.versionConflict)
    }
  }

  function failureNotice(mapped: MappedQuoteError): string {
    const specific = quoteBannerMessage(t.quotes, mapped)
    if (specific) return specific
    if (Object.keys(mappedToFieldErrors(t.quotes, mapped)).length > 0) return t.quotes.validation.review
    return mapped.bannerMessage || t.quotes.errors.unknown
  }

  function fail(errors: Record<string, string>, message: string | null, conflict = false) {
    setFieldErrors(errors)
    setBanner(message)
    setVersionConflict(conflict)
    const focused = focusFirstQuoteField(errors)
    if (!focused && !message && Object.keys(errors).length > 0) {
      setBanner(t.quotes.validation.review)
    }
  }

  async function handleSubmit(input: QuoteFormValues, pcbFiles: ReadonlyMap<string, File>) {
    setFieldErrors({})
    setBanner(null)
    setVersionConflict(false)

    if (mode === 'create') {
      const parsed = parseCreateQuote(input)

      const images = localImageErrors(input, pcbFiles, t.quotes)
      if (!parsed.ok || Object.keys(images).length > 0) {
        fail(
          { ...(parsed.ok ? {} : issuesToFieldErrors(t.quotes.validation, parsed.issues)), ...images },
          t.quotes.validation.review,
        )
        return
      }

      setSubmitting(true)

      try {
        const created = await repository.create(parsed.payload)
        await uploadPcbFiles(repository, created, input, pcbFiles)
        const imageErrors = {
          ...(await uploadLineFiles(repository, created, input, pcbFiles, t.quotes)),
          ...(await syncAssemblyImage(repository, created.id, input, pcbFiles, t.quotes)),
        }
        if (Object.keys(imageErrors).length > 0) {
          navigate(appQuoteEditPath(created.id), {
            replace: true,
            state: { fieldErrors: imageErrors, banner: t.quotes.validation.review },
          })
          return
        }
        navigate(opensQuotePreview(created.type) ? appQuotePreviewPath(created.id) : appQuotePath(created.id), {
          state: { notice: 'saved' },
        })
      } catch (error) {
        const mapped = mapQuoteError(error)
        fail(mappedToFieldErrors(t.quotes, mapped), failureNotice(mapped), mapped.versionConflict)
      } finally {
        setSubmitting(false)
      }

      return
    }

    if (!quote) {
      return
    }

    const parsed = parsePatchQuote(input, quote.version)

    const images = localImageErrors(input, pcbFiles, t.quotes)
    if (!parsed.ok || Object.keys(images).length > 0) {
      fail(
        { ...(parsed.ok ? {} : issuesToFieldErrors(t.quotes.validation, parsed.issues)), ...images },
        t.quotes.validation.review,
      )
      return
    }

    setSubmitting(true)

    try {
      const updated = await repository.update(quote.id, parsed.payload)
      await uploadPcbFiles(repository, updated, input, pcbFiles)
      const imageErrors = {
        ...(await uploadLineFiles(repository, updated, input, pcbFiles, t.quotes)),
        ...(await syncAssemblyImage(repository, updated.id, input, pcbFiles, t.quotes)),
      }
      if (Object.keys(imageErrors).length > 0) {
        setQuote(updated)
        setFormKey((value) => value + 1)
        fail(imageErrors, t.quotes.validation.review)
        return
      }
      navigate(opensQuotePreview(updated.type) ? appQuotePreviewPath(updated.id) : appQuotePath(updated.id), {
        state: { notice: 'saved' },
      })
    } catch (error) {
      const mapped = mapQuoteError(error)
      fail(mappedToFieldErrors(t.quotes, mapped), failureNotice(mapped), mapped.versionConflict)
    } finally {
      setSubmitting(false)
    }
  }

  const initial = quote ? quoteToForm(quote) : emptyQuoteForm(presetClientId)
  const lockedClient: PickedClient | null = quote
    ? {
        id: quote.client.id,
        legalName: quote.client.legalName,
        tradeName: quote.client.tradeName,
        rfc: quote.client.rfc,
        currency: quote.currency,
      }
    : null
  const backTo = mode === 'edit' && quote ? appQuotePath(quote.id) : paths.appQuotations

  let body: ReactNode

  if (mode === 'edit' && loadState === 'loading') {
    body = <p className={cn(AppTextStyles.bodySm, 'mt-8')}>{copy.loading}</p>
  } else if (mode === 'edit' && loadState === 'error') {
    body = (
      <div className="mt-8">
        <StatusBanner
          action={
            <Button type="button" size="sm" variant="secondary" onClick={() => setAttempt((value) => value + 1)}>
              {t.quotes.list.retry}
            </Button>
          }
        >
          {loadMessage}
        </StatusBanner>
      </div>
    )
  } else if (mode === 'edit' && quote && quote.status !== 'draft') {
    body = (
      <div className="mt-8 max-w-xl space-y-4">
        <h2 className={AppTextStyles.h3}>{copy.notDraftTitle}</h2>
        <StatusBanner>{copy.notDraftBody}</StatusBanner>
        <Button type="button" onClick={() => navigate(appQuotePath(quote.id))}>
          {copy.openDetail}
        </Button>
      </div>
    )
  } else {
    body = (
      <div className="mt-8">
        <QuoteForm
          key={`${mode}-${quote?.id ?? presetClientId}-${quote?.version ?? 'new'}-${formKey}`}
          mode={mode}
          quoteId={quote?.id}
          initial={initial}
          lockedClient={lockedClient}
          submitting={submitting}
          fieldErrors={fieldErrors}
          banner={banner}
          saveHint={previewSaved ? t.quotes.notice.previewWillUpdate : null}
          bannerAction={
            versionConflict ? (
              <Button type="button" size="sm" variant="secondary" onClick={() => void reloadQuote()}>
                {t.quotes.errors.reload}
              </Button>
            ) : undefined
          }
          onSubmit={(input, pcbFiles) => {
            void handleSubmit(input, pcbFiles)
          }}
          onCancel={() => navigate(backTo)}
        />
      </div>
    )
  }

  return (
    <QuotesPage wide>
      <div className="mx-auto w-full">
        <Link to={paths.appQuotations} className={cn(AppTextStyles.link, 'inline-flex')}>
          {copy.back}
        </Link>
        <h1 className={cn(AppTextStyles.h2, 'mt-3')}>{mode === 'create' ? copy.createTitle : copy.editTitle}</h1>
        <p className={cn(AppTextStyles.bodySm, 'mt-2')}>
          {mode === 'create' ? copy.createDescription : copy.editDescription}
        </p>
        {body}
      </div>
    </QuotesPage>
  )
}
