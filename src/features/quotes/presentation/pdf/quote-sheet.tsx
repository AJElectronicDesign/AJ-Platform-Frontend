import type { CardResource, PaymentTerms } from '@/features/quotes/domain/assembly'
import type { QuotePreview } from '@/features/quotes/domain/preview'
import { repricePreview } from '@/features/quotes/domain/preview-pricing'
import {
  buildSheet,
  notesForLocale,
  sheetMoney,
  sheetQuantity,
  termsLabel,
  textLines,
  totalCaption,
  type SheetLine,
  type SheetModel,
  type SheetRow,
} from '@/features/quotes/presentation/pdf/sheet-model'
import logoUrl from '@/shared/assets/images/logo.png'
import footerUrl from '@/shared/assets/images/quote/footer-corner-ref.png'
import headerUrl from '@/shared/assets/images/quote/header-bar.png'

const TERMS: PaymentTerms[] = ['net_30', 'net_60', 'net_90', 'net_120']

export function QuoteSheet({
  preview,
  folio,
  currency,
  cards,
  shippingCompany,
  clientLogoUrl,
  pcbUrls,
  vatRate = '0.1600',
  onChange,
}: {
  preview: QuotePreview
  folio: string
  currency: string
  cards: CardResource[]
  shippingCompany: string
  clientLogoUrl: string | null
  pcbUrls: Record<string, string>
  vatRate?: string
  onChange: (next: QuotePreview) => void
}) {
  const sheet = buildSheet({
    preview: {
      ...preview,
      notes: notesForLocale(preview.notes, preview.locale === 'en' ? 'en' : 'es'),
    },
    folio,
    currency,
    cards,
    shippingCompany,
    hasClientLogo: Boolean(clientLogoUrl),
  })

  function patch(partial: Partial<QuotePreview>) {
    onChange({ ...preview, ...partial })
  }

  function patchRow(sourceIndex: number, partial: Partial<QuotePreview['rows'][number]>) {
    const next = {
      ...preview,
      rows: preview.rows.map((row, index) => (index === sourceIndex ? { ...row, ...partial } : row)),
    }
    onChange(repricePreview(next, vatRate) ?? next)
  }

  function editLine(row: SheetRow, lineIndex: number, text: string) {
    const lines = textLines(row).map((line, index) => (index === lineIndex ? text : line.text))
    patchRow(row.sourceIndex, { description: lines.join('\n') })
  }

  return (
    <div className="quote-sheet-stack">
      {sheet.pages.map((page, pageIndex) => (
        <article key={pageIndex} className="quote-sheet" data-sheet-page={pageIndex + 1}>
          <SheetHeader
            sheet={sheet}
            issuedOn={preview.issuedOn}
            onCity={(city) => patch({ city })}
            onIssued={(issuedOn) => patch({ issuedOn })}
          />
          {page.first && clientLogoUrl ? <img src={clientLogoUrl} alt="" className="sheet-client-logo" /> : null}
          {page.first ? <Intro sheet={sheet} onChange={patch} /> : null}
          {page.first ? <h2 className="sheet-title">{sheet.locale === 'en' ? 'Quote' : 'Cotización'}</h2> : null}
          <table className="sheet-table">
            <thead>
              <tr>
                <th>{sheet.locale === 'en' ? 'Description' : 'Descripción'}</th>
                <th>{sheet.locale === 'en' ? 'Unit cost' : 'Costo unitario'}</th>
                <th>{sheet.locale === 'en' ? 'Quantity' : 'Cantidad'}</th>
                <th>{`Total ${currency}`}</th>
              </tr>
            </thead>
            <tbody>
              {page.rows.map((row) => (
                <tr key={row.sourceIndex}>
                  <td>
                    {row.lines.map((line, lineIndex) => (
                      <SheetLineView
                        key={lineIndex}
                        line={line}
                        pcbUrls={pcbUrls}
                        onText={(text) => editLine(row, textIndex(row.lines, lineIndex), text)}
                      />
                    ))}
                  </td>
                  <td className="sheet-num">
                    <input
                      aria-label={sheet.locale === 'en' ? 'Unit cost' : 'Costo unitario'}
                      value={sheetMoney(row.unitPrice)}
                      onChange={(event) => patchRow(row.sourceIndex, { unitPrice: event.target.value.replace(/[^0-9.-]/g, '') })}
                    />
                  </td>
                  <td className="sheet-num">
                    <input
                      aria-label={sheet.locale === 'en' ? 'Quantity' : 'Cantidad'}
                      value={sheetQuantity(row.quantity)}
                      onChange={(event) => patchRow(row.sourceIndex, { quantity: event.target.value })}
                    />
                  </td>
                  <td className="sheet-num sheet-strong">{sheetMoney(row.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {page.closing ? <Closing sheet={sheet} onNotes={(notes) => patch({ notes })} /> : null}
          <SheetFooter sheet={sheet} page={pageIndex + 1} total={sheet.pages.length} />
        </article>
      ))}
    </div>
  )
}

function textIndex(lines: SheetLine[], visualIndex: number): number {
  return lines.slice(0, visualIndex).filter((line) => line.kind === 'text').length
}

function SheetHeader({
  sheet,
  issuedOn,
  onCity,
  onIssued,
}: {
  sheet: SheetModel
  issuedOn: string
  onCity: (city: string) => void
  onIssued: (issuedOn: string) => void
}) {
  const match = /^(.*\d{4}),\s*(.*)\.$/.exec(sheet.issuedLine)
  const date = match?.[1] ?? sheet.issuedLine
  const place = match?.[2] ?? ''
  return (
    <div className="sheet-top">
      <img src={logoUrl} alt="" className="sheet-logo" />
      <img src={headerUrl} alt="" className="sheet-header-art" />
      <p className="sheet-date">
        <span className="sheet-date-hit">
          {`${date},\u00a0`}
          <input type="date" value={issuedOn.slice(0, 10)} aria-label={date} onChange={(event) => onIssued(event.target.value)} />
        </span>
        <input
          aria-label={place}
          value={place}
          style={{ width: `${Math.max(place.length, 4)}ch` }}
          onChange={(event) => onCity(event.target.value)}
        />
        <span>.</span>
      </p>
    </div>
  )
}

function Intro({ sheet, onChange }: { sheet: SheetModel; onChange: (partial: Partial<QuotePreview>) => void }) {
  const project = sheet.locale === 'en' ? 'Project name' : 'Nombre proyecto'
  const quote = sheet.locale === 'en' ? 'Quote' : 'Cotización'
  const company = sheet.locale === 'en' ? 'Company' : 'Empresa'
  const attention = sheet.locale === 'en' ? 'Attention to' : 'Atención a'
  const requested = sheet.locale === 'en' ? 'Requested by' : 'Solicitud por'
  const terms = sheet.locale === 'en' ? 'Payment terms' : 'Término de pago'
  return (
    <div className={sheet.hasClientLogo ? 'sheet-intro has-logo' : 'sheet-intro'}>
      <p className="sheet-project">
        <strong>{project}:</strong>{' '}
        <input value={sheet.projectName} aria-label={project} onChange={(event) => onChange({ projectName: event.target.value })} />
      </p>
      <div className="sheet-meta">
        <p><strong>{quote}:</strong> {sheet.folio}</p>
        <p>
          <strong>{company}:</strong>{' '}
          <input value={sheet.companyName} aria-label={company} onChange={(event) => onChange({ companyName: event.target.value })} />
        </p>
        <p>
          <strong>{attention}:</strong>{' '}
          <input value={sheet.attentionTo} aria-label={attention} onChange={(event) => onChange({ attentionTo: event.target.value })} />
        </p>
        <p>
          <strong>{requested}:</strong>{' '}
          <input value={sheet.requestedByEmail} aria-label={requested} onChange={(event) => onChange({ requestedByEmail: event.target.value })} />
        </p>
        <p>
          <input value={sheet.requestedByName} aria-label={sheet.requestedByName} onChange={(event) => onChange({ requestedByName: event.target.value })} />
        </p>
        <p>
          <strong>{terms}:</strong>{' '}
          <select
            aria-label={terms}
            value={sheet.paymentTerms}
            onChange={(event) => onChange({ paymentTerms: event.target.value as PaymentTerms })}
          >
            {TERMS.map((term) => (
              <option key={term} value={term}>{termsLabel(term, sheet.locale)}</option>
            ))}
          </select>
        </p>
      </div>
    </div>
  )
}

function SheetLineView({
  line,
  pcbUrls,
  onText,
}: {
  line: SheetLine
  pcbUrls: Record<string, string>
  onText: (text: string) => void
}) {
  if (line.kind === 'image') {
    const src = pcbUrls[line.cardId]
    return src ? <img src={src} alt="" className="sheet-pcb" data-pcb-image="" /> : null
  }
  return (
    <input
      className={`sheet-line sheet-line-${line.tone}`}
      value={line.text}
      onChange={(event) => onText(event.target.value)}
    />
  )
}

function Closing({ sheet, onNotes }: { sheet: SheetModel; onNotes: (notes: string) => void }) {
  const notesLabel = sheet.locale === 'en' ? 'Notes' : 'Notas'
  const signed = sheet.locale === 'en' ? 'Digitally signed by' : 'Firmado digitalmente por'
  const email = 'Email'
  const date = sheet.locale === 'en' ? 'Date' : 'Fecha'
  return (
    <div className="sheet-closing">
      {sheet.showVatBreakdown ? (
        <p className="sheet-total">{`${sheet.locale === 'en' ? 'Subtotal' : 'Subtotal'} ${sheetMoney(sheet.subtotal)}`}</p>
      ) : null}
      {sheet.showVatBreakdown ? (
        <p className="sheet-total">{`${sheet.locale === 'en' ? 'VAT 16%' : 'IVA 16%'} ${sheetMoney(sheet.vatAmount)}`}</p>
      ) : null}
      <p className="sheet-total">{`${totalCaption(sheet.currency, sheet.locale, !sheet.showVatBreakdown)} ${sheetMoney(sheet.total)}`}</p>
      {sheet.signedByName ? (
        <div className="sheet-sign">
          <p>{`${signed}: ${sheet.signedByName}`}</p>
          <p>{`${email}: ${sheet.signedByEmail}`}</p>
          <p>{`${date}: ${sheet.signedAtLabel}`}</p>
        </div>
      ) : null}
      <p className="sheet-notes-label">{notesLabel}:</p>
      <textarea className="sheet-notes" value={sheet.notes} rows={sheet.notes.split('\n').length} onChange={(event) => onNotes(event.target.value)} />
    </div>
  )
}

function SheetFooter({ sheet, page, total }: { sheet: SheetModel; page: number; total: number }) {
  return (
    <footer className="sheet-footer">
      <img src={footerUrl} alt="" className="sheet-corner" />
      <p className="sheet-page">{`${page}/${total}`}</p>
      <div className="sheet-address">
        {sheet.addressLines.map((line) => (
          <p key={line}>{line}</p>
        ))}
        <p className="sheet-contact">{`Tel: ${sheet.phone}`}</p>
        <p className="sheet-contact">{sheet.email}</p>
      </div>
    </footer>
  )
}
