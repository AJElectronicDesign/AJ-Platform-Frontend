import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import type { CertificateDocument } from '@/features/delivery-orders/presentation/pdf/certificate-document'
import {
  BLACK,
  GREEN,
  INK,
  LINE,
  PAGE_HEIGHT,
  PAGE_WIDTH,
  PAPER,
  RULE,
  WHITE,
  loadLetterhead,
  mm,
  paintFooter,
  paintLetterhead,
} from '@/shared/pdf/letterhead'

const ORDER_RED = rgb(0.75, 0, 0)
/** Last usable line above the letterhead footer, in mm from the top. */
const CONTENT_BOTTOM = 258

export async function buildCertificatePdf(document: CertificateDocument): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const letter = await loadLetterhead(doc)
  const pages: PDFPage[] = []

  function addPage(): { page: PDFPage; left: number; right: number } {
    const page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT])
    pages.push(page)
    const bounds = paintLetterhead(page, letter.logo, letter.header)
    return { page, ...bounds }
  }

  const first = addPage()
  let page = first.page
  let left = first.left
  let right = first.right
  let cursor = 36
  const copy = document.copy
  const titleWidth = letter.bold.widthOfTextAtSize(copy.title, 13)
  const titleX = (PAGE_WIDTH - titleWidth) / 2
  const titleY = PAGE_HEIGHT - mm(cursor)
  page.drawText(copy.title, { x: titleX, y: titleY, size: 13, font: letter.bold, color: INK })
  page.drawLine({
    start: { x: titleX, y: titleY - 2 },
    end: { x: titleX + titleWidth, y: titleY - 2 },
    thickness: 0.8,
    color: INK,
  })
  cursor += 8

  const leftLines = [
    [`${copy.folio}: `, document.folio],
    [`${copy.date}: `, document.dateLabel],
    [`${copy.companyName}: `, document.companyName],
    [`${copy.orderedBy}: `, document.orderedBy],
  ]
  leftLines.forEach(([label, value], index) => {
    const y = PAGE_HEIGHT - mm(cursor + index * 5)
    page.drawText(label ?? '', { x: left, y, size: 9, font: letter.bold, color: INK })
    const labelWidth = letter.bold.widthOfTextAtSize(label ?? '', 9)
    page.drawText(value ?? '', { x: left + labelWidth, y, size: 9, font: letter.font, color: INK })
  })
  const rightTop = PAGE_HEIGHT - mm(cursor)
  drawRightPair(page, `${copy.purchaseOrder}: `, document.purchaseOrder, right, rightTop, letter.bold, letter.bold, ORDER_RED)
  page.drawText(`${copy.deliverTo}:`, {
    x: right - letter.bold.widthOfTextAtSize(`${copy.deliverTo}:`, 9),
    y: rightTop - mm(5),
    size: 9,
    font: letter.bold,
    color: INK,
  })
  wrap(document.deliverTo, letter.font, 8, mm(70)).forEach((line, index) => {
    drawRight(page, line, right, rightTop - mm(10 + index * 4), letter.font, 8, INK)
  })
  cursor += Math.max(leftLines.length * 5, 22) + 4

  const productsWidth = letter.bold.widthOfTextAtSize(copy.products, 12)
  page.drawText(copy.products, {
    x: (PAGE_WIDTH - productsWidth) / 2,
    y: PAGE_HEIGHT - mm(cursor),
    size: 12,
    font: letter.bold,
    color: INK,
  })
  cursor += 6
  cursor = drawTableHead(page, document, left, right, cursor, letter.bold)

  for (const line of document.lines) {
    if (cursor > 250) {
      const next = addPage()
      page = next.page
      left = next.left
      right = next.right
      cursor = 36
      cursor = drawTableHead(page, document, left, right, cursor, letter.bold)
    }
    cursor = drawLine(page, line, left, right, cursor, letter.font, letter.bold)
  }

  if (drawClosing(null, document, left, right, cursor, letter.font, letter.bold) > CONTENT_BOTTOM) {
    const next = addPage()
    page = next.page
    left = next.left
    right = next.right
    cursor = 36
  }
  drawClosing(page, document, left, right, cursor, letter.font, letter.bold)

  pages.forEach((item, index) => {
    paintFooter(
      item,
      letter.footer,
      letter.font,
      [...document.addressLines, `Tel: ${document.phone}`, document.email],
      index + 1,
      pages.length,
    )
  })
  return doc.save()
}

function drawTableHead(
  page: PDFPage,
  document: CertificateDocument,
  left: number,
  right: number,
  cursor: number,
  bold: PDFFont,
): number {
  const copy = document.copy
  const top = PAGE_HEIGHT - mm(cursor)
  const height = mm(8)
  const cols = columns(left, right)
  page.drawRectangle({ x: left, y: top - height, width: right - left, height, borderColor: LINE, borderWidth: 0.6, color: RULE })
  const y = top - mm(5)
  center(page, copy.item, left, cols.qty, y, bold, 8)
  center(page, copy.quantity, cols.qty, cols.desc, y, bold, 8)
  center(page, copy.description, cols.desc, cols.price, y, bold, 8)
  center(page, `${copy.unitPrice} (${document.currency})`, cols.price, cols.amount, y, bold, 8)
  center(page, `${copy.amount} (${document.currency})`, cols.amount, right, y, bold, 8)
  return cursor + 8
}

function drawLine(
  page: PDFPage,
  line: CertificateDocument['lines'][number],
  left: number,
  right: number,
  cursor: number,
  font: PDFFont,
  bold: PDFFont,
): number {
  const cols = columns(left, right)
  const description = wrap(line.description, font, 8, cols.price - cols.desc - mm(4))
  const heightMm = Math.max(8, description.length * 4.2 + 3)
  const top = PAGE_HEIGHT - mm(cursor)
  const height = mm(heightMm)
  page.drawRectangle({ x: left, y: top - height, width: right - left, height, borderColor: LINE, borderWidth: 0.5 })
  for (const x of [cols.qty, cols.desc, cols.price, cols.amount]) {
    page.drawLine({ start: { x, y: top }, end: { x, y: top - height }, thickness: 0.5, color: LINE })
  }
  const y = top - mm(5)
  center(page, String(line.position), left, cols.qty, y, font, 8)
  center(page, line.quantity, cols.qty, cols.desc, y, font, 8)
  description.forEach((part, index) => {
    page.drawText(part, { x: cols.desc + mm(2), y: y - mm(index * 4), size: 8, font, color: BLACK })
  })
  center(page, line.unitPrice, cols.price, cols.amount, y, font, 8)
  center(page, line.amount, cols.amount, right, y, bold, 8)
  return cursor + heightMm
}

/** Draws totals, note, signatures and contact. With a null page it only measures; returns the last y in mm. */
function drawClosing(
  page: PDFPage | null,
  document: CertificateDocument,
  left: number,
  right: number,
  cursor: number,
  font: PDFFont,
  bold: PDFFont,
): number {
  const copy = document.copy
  const rows = [
    ...(document.onlyTotal
      ? []
      : [
          { label: copy.subtotal, amount: document.subtotal, emphasis: false },
          { label: copy.vat, amount: document.vatAmount, emphasis: false },
        ]),
    { label: copy.total, amount: document.total, emphasis: true },
  ]
  if (page) {
    const tableWidth = mm(78)
    const rowHeight = mm(7)
    const x = right - tableWidth
    let top = PAGE_HEIGHT - mm(cursor + 4)
    for (const row of rows) {
      const y = top - rowHeight
      const color = row.emphasis ? WHITE : BLACK
      const face = row.emphasis ? bold : font
      page.drawRectangle({
        x,
        y,
        width: tableWidth,
        height: rowHeight,
        borderColor: LINE,
        borderWidth: 0.7,
        color: row.emphasis ? GREEN : PAPER,
      })
      const textY = y + mm(2.2)
      page.drawText(row.label, { x: x + mm(2.5), y: textY, size: 10, font: face, color })
      const amountWidth = face.widthOfTextAtSize(row.amount, 10)
      page.drawText(row.amount, { x: x + tableWidth - mm(2.5) - amountWidth, y: textY, size: 10, font: face, color })
      top = y
    }
  }

  const text = (value: string, x: number, y: number, size: number, face: PDFFont) => {
    page?.drawText(value, { x, y: PAGE_HEIGHT - mm(y), size, font: face, color: INK })
  }
  const centered = (value: string, y: number, size: number, face: PDFFont) => {
    text(value, (PAGE_WIDTH - face.widthOfTextAtSize(value, size)) / 2, y, size, face)
  }
  const signLine = (y: number) => {
    page?.drawLine({
      start: { x: PAGE_WIDTH / 2 - mm(35), y: PAGE_HEIGHT - mm(y) },
      end: { x: PAGE_WIDTH / 2 + mm(35), y: PAGE_HEIGHT - mm(y) },
      thickness: 0.6,
      color: INK,
    })
  }

  let y = cursor + 4 + rows.length * 7 + 8
  text(`${copy.note}:`, left, y, 10, bold)
  y += 5
  for (const line of document.notes.split('\n')) {
    for (const part of wrap(line, bold, 10, right - left)) {
      text(part, left, y, 10, bold)
      y += 5
    }
  }

  y += 12
  for (const line of [
    `${copy.signed}: ${document.signedByName}`,
    `${copy.email}: ${document.signedByEmail}`,
    `${copy.signedDate}: ${document.signedAtLabel}`,
  ]) {
    centered(line, y, 9, bold)
    y += 4.4
  }

  const related = document.relatedDeliveries
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  if (related.length > 0) {
    y += 6
    text(copy.related, left, y, 9, bold)
    y += 4.4
    for (const line of related) {
      text(line, left, y, 9, font)
      y += 4.2
    }
  }

  y += 8
  centered(copy.received, y, 9, bold)
  y += 14
  signLine(y)
  y += 4.5
  centered(copy.signature, y, 9, font)

  y += 8
  for (const part of wrap(document.contactLine, font, 9, right - left)) {
    centered(part, y, 9, font)
    y += 4.4
  }
  return y
}

function columns(left: number, right: number) {
  const width = right - left
  return {
    qty: left + width * 0.08,
    desc: left + width * 0.22,
    price: left + width * 0.62,
    amount: left + width * 0.8,
  }
}

function center(page: PDFPage, text: string, from: number, to: number, y: number, font: PDFFont, size: number) {
  const width = font.widthOfTextAtSize(text, size)
  page.drawText(text, { x: from + Math.max(0, (to - from - width) / 2), y, size, font, color: BLACK })
}

function drawRight(
  page: PDFPage,
  text: string,
  right: number,
  y: number,
  font: PDFFont,
  size: number,
  color: typeof INK,
) {
  page.drawText(text, { x: right - font.widthOfTextAtSize(text, size), y, size, font, color })
}

function drawRightPair(
  page: PDFPage,
  label: string,
  value: string,
  right: number,
  y: number,
  font: PDFFont,
  bold: PDFFont,
  valueColor: typeof INK = INK,
) {
  const valueWidth = font.widthOfTextAtSize(value, 9)
  const labelWidth = bold.widthOfTextAtSize(label, 9)
  page.drawText(label, { x: right - valueWidth - labelWidth, y, size: 9, font: bold, color: INK })
  page.drawText(value, { x: right - valueWidth, y, size: 9, font, color: valueColor })
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  if (words.length === 0) return ['']
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    const next = current ? `${current} ${word}` : word
    if (font.widthOfTextAtSize(next, size) > maxWidth && current) {
      lines.push(current)
      current = word
    } else {
      current = next
    }
  }
  if (current) lines.push(current)
  return lines
}
