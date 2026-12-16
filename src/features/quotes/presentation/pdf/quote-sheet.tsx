import type { CardResource, PaymentTerms } from '@/features/quotes/domain/assembly'
import { isCalcRow, type QuotePreview } from '@/features/quotes/domain/preview'
import { repricePreview } from '@/features/quotes/domain/preview-pricing'
import { quoteFieldId } from '@/features/quotes/presentation/messages'
import {
  buildSheet,
  notesForLocale,
  sheetMoney,
  sheetQuantity,
  sheetTotalLines,
  termsLabel,
  textLines,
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
  lineImageUrls = {},
  assemblyImageUrl = null,
  showLineImages = false,
  showItemColumn = false,
  vatRate = '0.1600',
  errors = {},
  readOnly = false,
  onChange,
}: {
  preview: QuotePreview
  folio: string
  currency: string
  cards: CardResource[]
  shippingCompany: string
  clientLogoUrl: string | null
  pcbUrls: Record<string, string>
  /** Object URLs keyed by the preview row position. Servicio/Material only. */
  lineImageUrls?: Record<number, string>
  assemblyImageUrl?: string | null
  showLineImages?: boolean
  /** Servicio/Material y Proyecto: columna Ítem y cantidad antes del costo. */ 
  showItemColumn?: boolean
  vatRate?: string
  errors?: Record<string, string>
  /** Sent or closed quote: nothing changes. */
  readOnly?: boolean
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
    showLineImages,
    showItemColumn,
    assemblyHasImage: Boolean(assemblyImageUrl),
  })
  const imageUrls = assemblyImageUrl ? { ...pcbUrls, assembly: assemblyImageUrl } : pcbUrls

  function patch(partial: Partial<QuotePreview>) {
    if (readOnly) return
    onChange({ ...preview, ...partial })
  }

  function patchRow(sourceIndex: number, partial: Partial<QuotePreview['rows'][number]>) {
    if (readOnly) return
    const next = {
      ...preview,
      rows: preview.rows.map((row, index) => (index === sourceIndex ? { ...row, ...partial } : row)),
    }
    onChange(repricePreview(next, vatRate) ?? next)
  }

  function addRow() {
    if (readOnly) return
    const next = {
      ...preview,
      rows: [
        ...preview.rows,
        {
          position: preview.rows.length + 1,
          kind: 'custom' as const,
          cardId: null,
          description: '',
          quantity: '1',
          unitPrice: '0',
          lineTotal: '0.00',
        },
      ],
    }
    onChange(repricePreview(next, vatRate) ?? next)
  }

  /** Any row, shipping included, can be removed while another row remains. */
  function canRemove(): boolean {
    return !readOnly && preview.rows.length > 1
  }

  function removeRow(sourceIndex: number) {
    const row = preview.rows[sourceIndex]
    if (!row || !canRemove()) return
    const next = { ...preview, rows: preview.rows.filter((_, index) => index !== sourceIndex) }
    onChange(repricePreview(next, vatRate) ?? next)
  }

  function editLine(row: SheetRow, lineIndex: number, text: string) {
    // Pieces of a wrapped line join back with a space, so the wrap is not saved.
    const description = textLines(row)
      .map((line, index) => {
        const value = index === lineIndex ? text : line.text
        if (index === 0) return value
        return (line.continued ? ' ' : '\n') + value
      })
      .join('')
    patchRow(row.sourceIndex, { description })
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
            <SheetColumns showItemColumn={showItemColumn} showLineImages={showLineImages} />
            <thead>
              <tr>
                {showItemColumn ? <th className="sheet-item">{sheet.locale === 'en' ? 'Item' : 'Ítem'}</th> : null}
                <th>{sheet.locale === 'en' ? 'Description' : 'Descripción'}</th>
                {showItemColumn ? <th>{sheet.locale === 'en' ? 'Quantity' : 'Cantidad'}</th> : null}
                <th>{sheet.locale === 'en' ? 'Unit cost' : 'Costo unitario'}</th>
                {showLineImages ? <th>{sheet.locale === 'en' ? 'Image' : 'Imagen'}</th> : null}
                {showItemColumn ? null : <th>{sheet.locale === 'en' ? 'Quantity' : 'Cantidad'}</th>}
                <th>{`Total ${currency}`}</th>
              </tr>
            </thead>
            <tbody>
              {page.rows.map((row) => {
                const descriptionError = errors[`rows.${row.sourceIndex}.description`]
                const priceError = errors[`rows.${row.sourceIndex}.unitPrice`]
                const quantityError = errors[`rows.${row.sourceIndex}.quantity`]
                const source = preview.rows[row.sourceIndex]
                const amountsLocked = readOnly || (source ? isCalcRow(source) : false)
                return (
                <tr key={row.sourceIndex}>
                  {showItemColumn ? <td className="sheet-item">{row.position}</td> : null}
                  <td>
                    {row.lines.map((line, lineIndex) => (
                      <SheetLineView
                        key={lineIndex}
                        line={line}
                        pcbUrls={imageUrls}
                        id={line.kind === 'text' && textIndex(row.lines, lineIndex) === 0 ? quoteFieldId(`rows.${row.sourceIndex}.description`) : undefined}
                        invalid={Boolean(descriptionError) && line.kind === 'text' && textIndex(row.lines, lineIndex) === 0}
                        onText={(text) => editLine(row, textIndex(row.lines, lineIndex), text)}
                      />
                    ))}
                    {descriptionError ? <p className="sheet-field-error">{descriptionError}</p> : null}
                  </td>
                  {showItemColumn ? (
                    <td className="sheet-num">
                      <input
                        id={quoteFieldId(`rows.${row.sourceIndex}.quantity`)}
                        aria-label={sheet.locale === 'en' ? 'Quantity' : 'Cantidad'}
                        aria-invalid={Boolean(quantityError)}
                        value={sheetQuantity(row.quantity)}
                        readOnly={amountsLocked}
                        onChange={(event) => patchRow(row.sourceIndex, { quantity: event.target.value })}
                      />
                      {quantityError ? <p className="sheet-field-error">{quantityError}</p> : null}
                    </td>
                  ) : null}
                  <td className="sheet-num">
                    <input
                      id={quoteFieldId(`rows.${row.sourceIndex}.unitPrice`)}
                      aria-label={sheet.locale === 'en' ? 'Unit cost' : 'Costo unitario'}
                      aria-invalid={Boolean(priceError)}
                      value={sheetMoney(row.unitPrice)}
                      readOnly={amountsLocked}
                      onChange={(event) => patchRow(row.sourceIndex, { unitPrice: event.target.value.replace(/[^0-9.-]/g, '') })}
                    />
                    {priceError ? <p className="sheet-field-error">{priceError}</p> : null}
                  </td>
                  {showLineImages ? (
                    <td className="sheet-image">
                      {lineImageUrls[row.position] ? <img src={lineImageUrls[row.position]} alt="" className="sheet-line-image" /> : null}
                    </td>
                  ) : null}
                  {showItemColumn ? null : (
                    <td className="sheet-num">
                      <input
                        id={quoteFieldId(`rows.${row.sourceIndex}.quantity`)}
                        aria-label={sheet.locale === 'en' ? 'Quantity' : 'Cantidad'}
                        aria-invalid={Boolean(quantityError)}
                        value={sheetQuantity(row.quantity)}
                        readOnly={amountsLocked}
                        onChange={(event) => patchRow(row.sourceIndex, { quantity: event.target.value })}
                      />
                      {quantityError ? <p className="sheet-field-error">{quantityError}</p> : null}
                    </td>
                  )}
                  <td className="sheet-num sheet-strong sheet-row-end">
                    {sheetMoney(row.lineTotal)}
                    {canRemove() ? (
                      <button type="button" className="sheet-remove-row" onClick={() => removeRow(row.sourceIndex)}>
                        {sheet.locale === 'en' ? 'Remove' : 'Quitar'}
                      </button>
                    ) : null}
                  </td>
                </tr>
                )
              })}
            </tbody>
          </table>
          {!readOnly && pageIndex === sheet.pages.length - 1 ? (
            <button type="button" className="sheet-add-row" onClick={addRow}>
              {sheet.locale === 'en' ? 'Add row' : 'Agregar fila'}
            </button>
          ) : null}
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

/** Same column widths as the PDF, so long lines fit the description column. */
function SheetColumns({ showItemColumn, showLineImages }: { showItemColumn: boolean; showLineImages: boolean }) {
  if (!showItemColumn) {
    return (
      <colgroup>
        <col style={{ width: '56%' }} />
        <col style={{ width: '18%' }} />
        {showLineImages ? <col /> : null}
        <col style={{ width: '10%' }} />
        <col style={{ width: '16%' }} />
      </colgroup>
    )
  }
  if (!showLineImages) {
    return (
      <colgroup>
        <col style={{ width: '14mm' }} />
        <col style={{ width: '46%' }} />
        <col style={{ width: '15%' }} />
        <col style={{ width: '15%' }} />
        <col style={{ width: '16%' }} />
      </colgroup>
    )
  }
  return (
    <colgroup>
      <col style={{ width: '14mm' }} />
      <col style={{ width: '39%' }} />
      <col style={{ width: '13%' }} />
      <col style={{ width: '13%' }} />
      <col style={{ width: '13%' }} />
      <col style={{ width: '14%' }} />
    </colgroup>
  )
}

function SheetLineView({
  line,
  pcbUrls,
  id,
  invalid,
  onText,
}: {
  line: SheetLine
  pcbUrls: Record<string, string>
  id?: string
  invalid?: boolean
  onText: (text: string) => void
}) {
  if (line.kind === 'image') {
    const src = pcbUrls[line.cardId]
    if (!src) return null
    const thumb = line.cardId === 'assembly'
    return <img src={src} alt="" className={thumb ? 'sheet-assembly-thumb' : 'sheet-pcb'} data-pcb-image="" />
  }
  return (
    <input
      id={id}
      aria-invalid={invalid || undefined}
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
  const totals = sheetTotalLines(sheet)
  return (
    <div className="sheet-closing">
      <table className="sheet-totals">
        <tbody>
          {totals.map((row) => (
            <tr key={row.label} className={row.emphasis ? 'sheet-totals-grand' : undefined}>
              <td>{row.label}</td>
              <td className="sheet-totals-amount">{row.amount}</td>
            </tr>
          ))}
        </tbody>
      </table>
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
