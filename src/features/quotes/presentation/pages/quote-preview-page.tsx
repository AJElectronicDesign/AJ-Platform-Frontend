import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '@/features/auth/presentation/use-auth'
import type { QuoteDetail } from '@/features/quotes/domain/quote'
import type { PreviewLocale, PreviewRow, QuotePreview, SavePreviewBody } from '@/features/quotes/domain/preview'
import { buildQuotePdf, downloadPdf } from '@/features/quotes/presentation/pdf/quote-pdf'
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
  const { user } = useAuth()
  const [quote, setQuote] = useState<QuoteDetail | null>(null)
  const [preview, setPreview] = useState<QuotePreview | null>(null)
  const [pdfLocale, setPdfLocale] = useState<PreviewLocale | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    const language: PreviewLocale = locale === 'en' ? 'en' : 'es'
    void Promise.all([
      repository.get(quoteId, { signal: controller.signal }),
      repository.getPreview(quoteId, language, { signal: controller.signal }),
    ])
      .then(([nextQuote, nextPreview]) => {
        if (!controller.signal.aborted) {
          setQuote(nextQuote)
          setPreview(nextPreview)
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setMessage(t.quotes.errors.unknown)
      })
    return () => controller.abort()
  }, [locale, quoteId, repository, t.quotes.errors.unknown])

  function patchRow(index: number, partial: Partial<PreviewRow>) {
    setPreview((current) =>
      current
        ? { ...current, rows: current.rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...partial } : row)) }
        : current,
    )
  }

  function bodyFrom(current: QuotePreview, language: PreviewLocale): SavePreviewBody {
    return {
      locale: language,
      issuedOn: current.issuedOn,
      city: current.city,
      projectName: current.projectName,
      companyName: current.companyName,
      attentionTo: current.attentionTo,
      requestedByName: current.requestedByName,
      requestedByEmail: current.requestedByEmail,
      paymentTerms: current.paymentTerms,
      notes: current.notes,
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
    setBusy(true)
    try {
      const saved = await repository.savePreview(quoteId, bodyFrom(preview, preview.locale))
      setPreview(saved)
      setMessage(t.quotes.notice.saved)
    } catch {
      setMessage(t.quotes.errors.unknown)
    } finally {
      setBusy(false)
    }
  }

  async function download(language: PreviewLocale) {
    if (!quote) return
    setBusy(true)
    setPdfLocale(null)
    try {
      const loaded = preview && preview.locale === language ? preview : await repository.getPreview(quoteId, language)
      const document = {
        ...loaded,
        signedByName: loaded.signedByName ?? user?.name ?? null,
        signedByEmail: loaded.signedByEmail ?? user?.email ?? null,
        signedAt: loaded.signedAt ?? new Date().toISOString(),
      }
      const bytes = await buildQuotePdf({ preview: document, folio: quote.folio, currency: quote.currency })
      downloadPdf(bytes, `${quote.folio}-${language}.pdf`)
    } catch {
      setMessage(t.quotes.errors.unknown)
    } finally {
      setBusy(false)
    }
  }

  return (
    <QuotesPage>
      <div className="mx-auto max-w-5xl">
        <Link to={quote ? appQuotePath(quote.id) : '/app/cotizaciones'} className={AppTextStyles.link}>
          {t.quotes.detail.backToList}
        </Link>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <h1 className={AppTextStyles.h2}>{copy.previewTitle}</h1>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" disabled={!preview || busy} onClick={() => void save()}>
              {t.quotes.form.save}
            </Button>
            <Button type="button" disabled={!preview || busy} onClick={() => setPdfLocale(locale === 'en' ? 'en' : 'es')}>
              PDF
            </Button>
          </div>
        </div>
        {message ? <p className="mt-4 text-sm text-ink-muted">{message}</p> : null}
        {preview ? (
          <div className="mt-6 space-y-4 rounded-3xl border border-border bg-white p-5 text-ink shadow-sm">
            <p className="text-sm">{preview.issuedOn}, {preview.city}</p>
            <p className="font-semibold">{preview.issuer.legalName}</p>
            <p>{copy.serviceName}: {preview.projectName}</p>
            <p>{t.quotes.detail.client}: {preview.companyName}</p>
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-ink-muted">
                  <th className="py-2">{t.quotes.form.description}</th>
                  <th>{t.quotes.form.unitPrice}</th>
                  <th>{t.quotes.form.quantity}</th>
                  <th>{t.quotes.form.lineTotal}</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((row, index) => (
                  <tr key={`${row.kind}-${index}`} className="border-b border-border align-top">
                    <td className="py-2">
                      <textarea className="w-full rounded-xl border border-border bg-white p-2" value={row.description} onChange={(event) => patchRow(index, { description: event.target.value })} />
                    </td>
                    <td><input className="w-28 rounded-xl border border-border p-2" value={row.unitPrice} onChange={(event) => patchRow(index, { unitPrice: event.target.value })} /></td>
                    <td><input className="w-24 rounded-xl border border-border p-2" value={row.quantity} onChange={(event) => patchRow(index, { quantity: event.target.value })} /></td>
                    <td className="tabular-nums">{row.lineTotal}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {preview.showVatBreakdown ? (
              <p>{t.quotes.detail.subtotal} {preview.subtotal} · {t.quotes.detail.vat} {preview.vatAmount}</p>
            ) : null}
            <p className="text-lg font-bold">{t.quotes.detail.total} {preview.total} {quote?.currency}</p>
            <label className="block text-sm">
              {t.quotes.form.notes}
              <textarea className="mt-1 w-full rounded-xl border border-border p-2" value={preview.notes ?? ''} onChange={(event) => setPreview({ ...preview, notes: event.target.value })} />
            </label>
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
