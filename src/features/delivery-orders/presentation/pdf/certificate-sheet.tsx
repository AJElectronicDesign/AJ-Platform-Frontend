import type { CertificateDocument } from '@/features/delivery-orders/presentation/pdf/certificate-document'
import logoUrl from '@/shared/assets/images/logo.png'
import footerUrl from '@/shared/assets/images/quote/footer-corner-ref.png'
import headerUrl from '@/shared/assets/images/quote/header-bar.png'

export function CertificateSheet({ document }: { document: CertificateDocument }) {
  const copy = document.copy
  const related = document.relatedDeliveries
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

  return (
    <article className="quote-sheet">
      <div className="sheet-top">
        <img src={logoUrl} alt="" className="sheet-logo" />
        <img src={headerUrl} alt="" className="sheet-header-art" />
      </div>
      <h2 className="sheet-title">{copy.title}</h2>
      <div className="sheet-intro certificate-intro">
        <div>
          <p>
            <strong>{copy.folio}:</strong> {document.folio}
          </p>
          <p>
            <strong>{copy.date}:</strong> {document.dateLabel}
          </p>
          <p>
            <strong>{copy.companyName}:</strong> {document.companyName}
          </p>
          <p>
            <strong>{copy.orderedBy}:</strong> {document.orderedBy}
          </p>
        </div>
        <div className="sheet-meta">
          <p>
            <strong>{copy.purchaseOrder}:</strong> <span className="certificate-po">{document.purchaseOrder}</span>
          </p>
          <p>
            <strong>{copy.deliverTo}:</strong>
          </p>
          <p className="whitespace-pre-wrap">{document.deliverTo}</p>
        </div>
      </div>
      <h2 className="sheet-title">{copy.products}</h2>
      <table className="sheet-table">
        <thead>
          <tr>
            <th className="sheet-item">{copy.item}</th>
            <th>{copy.quantity}</th>
            <th>{copy.description}</th>
            <th>{`${copy.unitPrice} (${document.currency})`}</th>
            <th>{`${copy.amount} (${document.currency})`}</th>
          </tr>
        </thead>
        <tbody>
          {document.lines.map((line) => (
            <tr key={line.position}>
              <td className="sheet-item">{line.position}</td>
              <td className="certificate-num">{line.quantity}</td>
              <td>{line.description}</td>
              <td className="certificate-num">{line.unitPrice}</td>
              <td className="certificate-num sheet-strong">{line.amount}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="sheet-closing">
        <table className="sheet-totals">
          <tbody>
            {document.onlyTotal ? null : (
              <>
                <tr>
                  <td>{copy.subtotal}</td>
                  <td className="sheet-totals-amount">{document.subtotal}</td>
                </tr>
                <tr>
                  <td>{copy.vat}</td>
                  <td className="sheet-totals-amount">{document.vatAmount}</td>
                </tr>
              </>
            )}
            <tr className="sheet-totals-grand">
              <td>{copy.total}</td>
              <td className="sheet-totals-amount">{document.total}</td>
            </tr>
          </tbody>
        </table>
        <p className="sheet-notes-label certificate-note-label">{copy.note}:</p>
        <p className="certificate-note whitespace-pre-wrap">{document.notes}</p>
        <div className="certificate-sign">
          <p>{`${copy.signed}: ${document.signedByName}`}</p>
          <p>{`${copy.email}: ${document.signedByEmail}`}</p>
          <p>{`${copy.signedDate}: ${document.signedAtLabel}`}</p>
        </div>
        {related.length > 0 ? (
          <div className="certificate-related">
            <p className="sheet-notes-label">{copy.related}</p>
            {related.map((line, index) => (
              <p key={`${line}-${index}`}>{line}</p>
            ))}
          </div>
        ) : null}
        <div className="certificate-sign certificate-received">
          <p>{copy.received}</p>
          <span className="certificate-sign-line" />
          <p className="certificate-sign-caption">{copy.signature}</p>
        </div>
        <p className="certificate-contact">{document.contactLine}</p>
      </div>
      <footer className="sheet-footer">
        <img src={footerUrl} alt="" className="sheet-corner" />
        <p className="sheet-page">1/1</p>
        <div className="sheet-address">
          {document.addressLines.map((line) => (
            <p key={line}>{line}</p>
          ))}
          <p className="sheet-contact">{`Tel: ${document.phone}`}</p>
          <p className="sheet-contact">{document.email}</p>
        </div>
      </footer>
    </article>
  )
}
