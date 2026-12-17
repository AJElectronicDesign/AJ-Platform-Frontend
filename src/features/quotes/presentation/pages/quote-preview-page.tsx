import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '@/features/auth/presentation/use-auth'
import { useClientRepository } from '@/features/clients/presentation/use-client-repository'
import { previewWithoutExcludedSections } from '@/features/quotes/domain/included-sections'
import { alignPreviewVat } from '@/features/quotes/domain/preview-pricing'
import { previewRowIssues } from '@/features/quotes/domain/preview-rows'
import type { QuoteDetail } from '@/features/quotes/domain/quote'
import type { PreviewLocale, QuotePreview, SavePreviewBody } from '@/features/quotes/domain/preview'
import { buildQuotePdf, downloadPdf } from '@/features/quotes/presentation/pdf/quote-pdf'
import { QuoteSheet } from '@/features/quotes/presentation/pdf/quote-sheet'
import { notesForLocale } from '@/features/quotes/presentation/pdf/sheet-model'
import { focusFirstQuoteField, issuesToFieldErrors } from '@/features/quotes/presentation/messages'
import { QuotesPage } from '@/features/quotes/presentation/quotes-page'
import { useQuoteRepository } from '@/features/quotes/presentation/use-quote-repository'
import { appQuotePath } from '@/shared/constants/paths'
import { useI18n } from '@/shared/i18n'
import { AppTextStyles } from '@/shared/theme'
import { Button } from '@/shared/ui/button'

export function QuotePreviewPage() {
  const { t, locale } = useI18n()
  const copy = t.quotes.assembly
  const params = useParams()
  const quoteId = params.quoteId ?? ''
  const repository = useQuoteRepository()
  const clients = useClientRepository()
  const { user } = useAuth()
  const [quote, setQuote] = useState<QuoteDetail | null>(null)
  const [preview, setPreview] = useState<QuotePreview | null>(null)
  const [pdfLocale, setPdfLocale] = useState<PreviewLocale | null>(null)
  const [pcbUrls, setPcbUrls] = useState<Record<string, string>>({})
  const [lineImageUrls, setLineImageUrls] = useState<Record<number, string>>({})
  const [assemblyImageUrl, setAssemblyImageUrl] = useState<string | null>(null)
  const [clientLogoUrl, setClientLogoUrl] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(false)
  const editable = quote?.status === 'draft'

  useEffect(() => {
    const controller = new AbortController()
    const language: PreviewLocale = locale === 'en' ? 'en' : 'es'
    void Promise.all([
      repository.get(quoteId, { signal: controller.signal }),
      repository.getPreview(quoteId, language, { signal: controller.signal }),
    ])
      .then(async ([nextQuote, nextPreview]) => {
        if (controller.signal.aborted) return
        setQuote(nextQuote)
        setDirty(false)
        setPreview(visiblePreview(nextQuote, {
          ...nextPreview,
          notes: notesForLocale(nextPreview.notes, nextPreview.locale === 'en' ? 'en' : 'es'),
        }))
        const urls: Record<string, string> = {}
        await Promise.all(
          (nextQuote.assembly?.cards ?? [])
            .filter((card) => card.pcb.hasImage)
            .map(async (card) => {
              try {
                const blob = await repository.getPcbImage(nextQuote.id, card.id)
                urls[card.id] = URL.createObjectURL(blob)
              } catch {
                // The PCB image is optional. The sheet still renders without it.
              }
            }),
        )
        const lineUrls: Record<number, string> = {}
        if (nextQuote.type === 'services_material') {
          await Promise.all(
            (nextQuote.lineQuote?.lines ?? [])
              .filter((line) => line.hasImage && line.id)
              .map(async (line) => {
                try {
                  const blob = await repository.getLineImage(nextQuote.id, line.id as string)
                  lineUrls[line.position] = URL.createObjectURL(blob)
                } catch {
                  // A missing thumbnail leaves the image cell empty.
                }
              }),
          )
        }
        let assemblyUrl: string | null = null
        if (nextQuote.type === 'assemblies' && nextQuote.assembly?.hasImage) {
          try {
            const blob = await repository.getAssemblyImage(nextQuote.id)
            assemblyUrl = URL.createObjectURL(blob)
          } catch {
            assemblyUrl = null
          }
        }
        if (!controller.signal.aborted) {
          setPcbUrls(urls)
          setLineImageUrls(lineUrls)
          setAssemblyImageUrl(assemblyUrl)
        }
        if (clients) {
          try {
            const detail = await clients.get(nextQuote.clientId)
            if (detail.hasLogo && !controller.signal.aborted) {
              const blob = await clients.getLogo(nextQuote.clientId)
              setClientLogoUrl(URL.createObjectURL(blob))
            }
          } catch {
            setClientLogoUrl(null)
          }
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setMessage(t.quotes.errors.unknown)
      })
    return () => controller.abort()
  }, [clients, locale, quoteId, repository, t.quotes.errors.unknown])

  /**
   * Calculator rows keep the amounts the API sends (the calculator prices them), so
   * the PDF, the saved quote and the purchase order show the same numbers.
   */
  function visiblePreview(quote: QuoteDetail, document: QuotePreview): QuotePreview {
    const assembly = quote.assembly
    return alignPreviewVat(
      previewWithoutExcludedSections(
        document,
        assembly ?? { includeComponents: true, includePcb: true },
        quote.vatRate,
      ),
      quote.lineQuote?.addVat ?? quote.assembly?.addVat,
    )
  }

  function bodyFrom(current: QuotePreview, language: PreviewLocale): SavePreviewBody {
    return {
      locale: language,
      issuedOn: current.issuedOn,
      city: current.city ?? '',
      projectName: current.projectName ?? quote?.projectName ?? '',
      companyName: current.companyName ?? '',
      attentionTo: current.attentionTo ?? '',
      requestedByName: current.requestedByName,
      requestedByEmail: current.requestedByEmail,
      paymentTerms: current.paymentTerms,
      notes: notesForLocale(current.notes, language),
      addVat: current.addVat,
      rows: current.rows.map((row) => ({
        kind: row.kind,
        cardId: row.cardId,
        description: row.description,
        quantity: row.quantity,
        unitPrice: row.unitPrice,
      })),
      signedByName: user?.name ?? current.signedByName,
      signedByEmail: user?.email ?? current.signedByEmail,
      signedAt: new Date().toISOString(),
    }
  }

  async function save() {
    if (!preview) return
    const issues = previewRowIssues(preview.rows)
    if (issues.length > 0) {
      const errors = issuesToFieldErrors(t.quotes.validation, issues)
      setRowErrors(errors)
      setMessage(t.quotes.validation.review)
      focusFirstQuoteField(errors)
      return
    }
    setRowErrors({})
    setBusy(true)
    try {
      const saved = await repository.savePreview(quoteId, bodyFrom(preview, preview.locale))
      setPreview(quote ? visiblePreview(quote, saved) : saved)
      setDirty(false)
      setMessage(t.quotes.notice.saved)
    } catch {
      setMessage(t.quotes.errors.unknown)
    } finally {
      setBusy(false)
    }
  }

  function requestPdf() {
    if (dirty) {
      setMessage(t.quotes.notice.saveBeforePdf)
      return
    }
    setPdfLocale(locale === 'en' ? 'en' : 'es')
  }

  async function download(language: PreviewLocale) {
    if (!quote || !preview) return
    setPdfLocale(null)
    if (dirty) {
      setMessage(t.quotes.notice.saveBeforePdf)
      return
    }
    setBusy(true)
    try {
      const loaded = preview.locale === language ? preview : visiblePreview(quote, await repository.getPreview(quoteId, language))
      const document: QuotePreview = {
        ...loaded,
        locale: language,
        projectName: loaded.projectName ?? quote.projectName,
        notes: notesForLocale(loaded.notes, language),
        signedByName: loaded.signedByName ?? user?.name ?? null,
        signedByEmail: loaded.signedByEmail ?? user?.email ?? null,
        signedAt: loaded.signedAt ?? new Date().toISOString(),
      }
      const lineImages: Record<number, Uint8Array> = {}
      if (quote.type === 'services_material') {
        await Promise.all(
          (quote.lineQuote?.lines ?? [])
            .filter((line) => line.hasImage && line.id)
            .map(async (line) => {
              try {
                const blob = await repository.getLineImage(quote.id, line.id as string)
                lineImages[line.position] = new Uint8Array(await blob.arrayBuffer())
              } catch {
                // The cell stays empty.
              }
            }),
        )
      }
      let assemblyImage: Uint8Array | null = null
      if (quote.type === 'assemblies' && quote.assembly?.hasImage) {
        try {
          const blob = await repository.getAssemblyImage(quote.id)
          assemblyImage = new Uint8Array(await blob.arrayBuffer())
        } catch {
          assemblyImage = null
        }
      }
      const pcbImages: Record<string, Uint8Array> = {}
      await Promise.all(
        (quote.assembly?.cards ?? [])
          .filter((card) => card.pcb.hasImage)
          .map(async (card) => {
            try {
              const blob = await repository.getPcbImage(quote.id, card.id)
              pcbImages[card.id] = new Uint8Array(await blob.arrayBuffer())
            } catch {
              // Optional image.
            }
          }),
      )
      let clientLogo: Uint8Array | null = null
      if (clients) {
        try {
          const detail = await clients.get(quote.clientId)
          if (detail.hasLogo) {
            clientLogo = new Uint8Array(await (await clients.getLogo(quote.clientId)).arrayBuffer())
          }
        } catch {
          clientLogo = null
        }
      }
      const bytes = await buildQuotePdf({
        preview: document,
        folio: quote.folio,
        currency: quote.currency,
        cards: quote.assembly?.cards ?? [],
        shippingCompany: quote.client.tradeName || document.companyName || '',
        clientLogo,
        pcbImages,
        showLineImages: quote.type === 'services_material',
        showItemColumn: quote.type === 'services_material' || quote.type === 'projects',
        lineImages,
        assemblyImage,
      })
      downloadPdf(bytes, `${quote.folio}-${language}.pdf`)
    } catch {
      setMessage(t.quotes.errors.unknown)
    } finally {
      setBusy(false)
    }
  }

  const shown = preview
    ? {
        ...preview,
        projectName: preview.projectName ?? quote?.projectName ?? null,
        signedByName: preview.signedByName ?? user?.name ?? null,
        signedByEmail: preview.signedByEmail ?? user?.email ?? null,
        signedAt: preview.signedAt ?? new Date().toISOString(),
      }
    : null

  return (
    <QuotesPage>
      <div className="mx-auto max-w-[220mm]">
        <Link to={quote ? appQuotePath(quote.id) : '/app/cotizaciones'} className={AppTextStyles.link}>
          {t.quotes.detail.backToList}
        </Link>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <h1 className={AppTextStyles.h2}>{copy.previewTitle}</h1>
          <div className="flex gap-2">
            {editable ? (
              <Button type="button" variant="secondary" disabled={!preview || busy} onClick={() => void save()}>
                {t.quotes.form.save}
              </Button>
            ) : null}
            <Button type="button" disabled={!preview || busy} onClick={requestPdf}>
              PDF
            </Button>
          </div>
        </div>
        {message ? <p className="mt-4 text-sm text-ink-muted">{message}</p> : null}
        {shown && quote ? (
          <div className="mt-6 overflow-x-auto">
            <QuoteSheet
              preview={shown}
              folio={quote.folio}
              currency={quote.currency}
              cards={quote.assembly?.cards ?? []}
              shippingCompany={quote.client.tradeName || shown.companyName || ''}
              clientLogoUrl={clientLogoUrl}
              pcbUrls={pcbUrls}
              lineImageUrls={lineImageUrls}
              assemblyImageUrl={assemblyImageUrl}
              showLineImages={quote.type === 'services_material'}
              showItemColumn={quote.type === 'services_material' || quote.type === 'projects'}
              vatRate={quote.vatRate}
              errors={rowErrors}
              readOnly={!editable}
              onChange={(next) => {
                setRowErrors({})
                setDirty(true)
                setMessage(null)
                setPreview(next)
              }}
            />
          </div>
        ) : (
          <p className="mt-8">{t.quotes.detail.loading}</p>
        )}
      </div>
      {pdfLocale ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" role="dialog" aria-modal="true" aria-labelledby="pdf-language-title">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 text-ink shadow-sm">
            <h2 id="pdf-language-title" className={AppTextStyles.h3}>{t.common.language}</h2>
            <div className="mt-4 flex gap-2">
              <Button type="button" onClick={() => void download('es')}>Español</Button>
              <Button type="button" variant="secondary" onClick={() => void download('en')}>English</Button>
              <Button type="button" variant="ghost" onClick={() => setPdfLocale(null)}>{t.quotes.form.cancel}</Button>
            </div>
          </div>
        </div>
      ) : null}
    </QuotesPage>
  )
}
