import { PDFDocument, type PDFFont, type PDFImage, type PDFPage, type RGB } from 'pdf-lib'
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
import type { CardResource } from '@/features/quotes/domain/assembly'
import type { QuotePreview } from '@/features/quotes/domain/preview'
import {
  buildSheet,
  notesForLocale,
  rowHeightMm,
  sheetMoney,
  sheetQuantity,
  sheetTotalLines,
  termsLabel,
  type SheetLine,
  type SheetModel,
  type SheetPage,
  type SheetRow,
} from '@/features/quotes/presentation/pdf/sheet-model'
export async function buildQuotePdf(options: {
  preview: QuotePreview
  folio: string
  currency: string
  cards: CardResource[]
  shippingCompany: string
  clientLogo?: Uint8Array | null
  pcbImages?: Record<string, Uint8Array>
  showLineImages?: boolean
  showItemColumn?: boolean
  lineImages?: Record<number, Uint8Array>
  assemblyImage?: Uint8Array | null
}): Promise<Uint8Array> {
  const locale = options.preview.locale === 'en' ? 'en' : 'es'
  const sheet = buildSheet({
    preview: { ...options.preview, notes: notesForLocale(options.preview.notes, locale) },
    folio: options.folio,
    currency: options.currency,
    cards: options.cards,
    shippingCompany: options.shippingCompany,
    hasClientLogo: Boolean(options.clientLogo),
    showLineImages: options.showLineImages,
    showItemColumn: options.showItemColumn,
    assemblyHasImage: Boolean(options.assemblyImage),
  })
  const doc = await PDFDocument.create()
  const { font, bold, logo, header, footer } = await loadLetterhead(doc)
  const clientLogo = options.clientLogo ? await embedAny(doc, options.clientLogo) : null
  const images = new Map<string, PDFImage>()
  for (const [cardId, bytes] of Object.entries(options.pcbImages ?? {})) {
    images.set(cardId, await embedAny(doc, bytes))
  }
  for (const [position, bytes] of Object.entries(options.lineImages ?? {})) {
    images.set(`line:${position}`, await embedAny(doc, bytes))
  }
  if (options.assemblyImage) images.set('assembly', await embedAny(doc, options.assemblyImage))

  sheet.pages.forEach((pageModel, index) => {
    const page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT])
    drawPage(page, sheet, pageModel, index, font, bold, logo, header, footer, clientLogo, images)
  })
  return doc.save()
}

async function embedAny(doc: PDFDocument, bytes: Uint8Array): Promise<PDFImage> {
  const data = new Uint8Array(bytes)
  try {
    return await doc.embedPng(data)
  } catch {
    return doc.embedJpg(data)
  }
}

function drawPage(
  page: PDFPage,
  sheet: SheetModel,
  model: SheetPage,
  index: number,
  font: PDFFont,
  bold: PDFFont,
  logo: PDFImage,
  header: PDFImage,
  footer: PDFImage,
  clientLogo: PDFImage | null,
  images: Map<string, PDFImage>,
) {
  const { left, right } = paintLetterhead(page, logo, header)
  drawRight(page, sheet.issuedLine, right, PAGE_HEIGHT - mm(24), font, 9, INK)

  let cursor = 34
  if (model.first && clientLogo) {
    const size = mm(14)
    page.drawImage(clientLogo, { x: right - size, y: PAGE_HEIGHT - mm(40), width: size, height: size })
  }
  if (model.first) {
    cursor = clientLogo ? 44 : 36
    page.drawText(`${sheet.locale === 'en' ? 'Project name' : 'Nombre proyecto'}: ${sheet.projectName}`, {
      x: left,
      y: PAGE_HEIGHT - mm(cursor),
      size: 11,
      font: bold,
      color: INK,
    })
    const meta = [
      [`${sheet.locale === 'en' ? 'Quote' : 'Cotización'}: `, sheet.folio],
      [`${sheet.locale === 'en' ? 'Company' : 'Empresa'}: `, sheet.companyName],
      [`${sheet.locale === 'en' ? 'Attention to' : 'Atención a'}: `, sheet.attentionTo],
      [`${sheet.locale === 'en' ? 'Requested by' : 'Solicitud por'}: `, sheet.requestedByEmail],
      ['', sheet.requestedByName],
      [`${sheet.locale === 'en' ? 'Payment terms' : 'Término de pago'}: `, termsLabel(sheet.paymentTerms, sheet.locale)],
    ]
    meta.forEach(([label, value], line) => {
      drawRightPair(page, label, value, right, PAGE_HEIGHT - mm(cursor + line * 4.2), font, bold)
    })
    cursor += meta.length * 4.2 + 6
    const title = sheet.locale === 'en' ? 'Quote' : 'Cotización'
    const titleWidth = bold.widthOfTextAtSize(title, 13)
    const titleX = (PAGE_WIDTH - titleWidth) / 2
    const titleY = PAGE_HEIGHT - mm(cursor)
    page.drawText(title, { x: titleX, y: titleY, size: 13, font: bold, color: INK })
    page.drawLine({ start: { x: titleX, y: titleY - 2 }, end: { x: titleX + titleWidth, y: titleY - 2 }, thickness: 0.8, color: INK })
    cursor += 6
  }

  cursor = drawTableHead(page, sheet, left, right, cursor, bold)
  model.rows.forEach((row) => {
    cursor = drawRow(page, sheet, row, left, right, cursor, font, bold, images)
  })
  if (model.closing) drawClosing(page, sheet, left, right, cursor, font, bold)
  drawFooter(page, sheet, index + 1, sheet.pages.length, footer, font)
}

function drawTableHead(page: PDFPage, sheet: SheetModel, left: number, right: number, cursor: number, bold: PDFFont): number {
  const top = PAGE_HEIGHT - mm(cursor)
  const height = mm(7)
  const cols = columns(left, right, sheet.showLineImages, sheet.showItemColumn)
  page.drawRectangle({ x: left, y: top - height, width: right - left, height, borderColor: LINE, borderWidth: 0.6, color: RULE })
  const y = top - mm(4.5)
  if (sheet.showItemColumn) {
    center(page, sheet.locale === 'en' ? 'Item' : 'Ítem', left, cols.item, y, bold, 8)
    center(page, sheet.locale === 'en' ? 'Description' : 'Descripción', cols.item, cols.desc, y, bold, 8)
    center(page, sheet.locale === 'en' ? 'Quantity' : 'Cantidad', cols.desc, cols.qty, y, bold, 8)
    center(page, sheet.locale === 'en' ? 'Unit cost' : 'Costo unitario', cols.qty, cols.unit, y, bold, 8)
    if (sheet.showLineImages) center(page, sheet.locale === 'en' ? 'Image' : 'Imagen', cols.unit, cols.image, y, bold, 8)
    center(page, `Total ${sheet.currency}`, sheet.showLineImages ? cols.image : cols.unit, right, y, bold, 8)
  } else {
    center(page, sheet.locale === 'en' ? 'Description' : 'Descripción', left, cols.unit, y, bold, 8)
    center(page, sheet.locale === 'en' ? 'Unit cost' : 'Costo unitario', cols.unit, cols.qty, y, bold, 8)
    center(page, sheet.locale === 'en' ? 'Quantity' : 'Cantidad', cols.qty, cols.total, y, bold, 8)
    center(page, `Total ${sheet.currency}`, cols.total, right, y, bold, 8)
  }
  return cursor + 7
}

function drawRow(
  page: PDFPage,
  sheet: SheetModel,
  row: SheetRow,
  left: number,
  right: number,
  cursor: number,
  font: PDFFont,
  bold: PDFFont,
  images: Map<string, PDFImage>,
): number {
  const heightMm = rowHeightMm(row)
  const top = PAGE_HEIGHT - mm(cursor)
  const height = mm(heightMm)
  const cols = columns(left, right, sheet.showLineImages, sheet.showItemColumn)
  page.drawRectangle({ x: left, y: top - height, width: right - left, height, borderColor: LINE, borderWidth: 0.5 })
  const guides = sheet.showItemColumn
    ? [cols.item, cols.desc, cols.qty, cols.unit, ...(sheet.showLineImages ? [cols.image] : [])]
    : [cols.unit, cols.qty, cols.total]
  for (const x of guides) {
    page.drawLine({ start: { x, y: top }, end: { x, y: top - height }, thickness: 0.5, color: LINE })
  }
  let textTop = cursor + 3.2
  const textLeft = sheet.showItemColumn ? cols.item : left
  const descriptionRight = sheet.showItemColumn ? cols.desc : cols.unit
  row.lines.forEach((line) => {
    textTop = drawLine(page, line, textLeft + mm(2), textTop, font, images, descriptionRight)
  })
  const amountY = top - height / 2 - 3
  if (sheet.showItemColumn) {
    center(page, String(row.position), left, cols.item, amountY, font, 8)
    drawRight(page, sheetQuantity(row.quantity), cols.qty - mm(2), amountY, font, 8, BLACK)
    drawRight(page, sheetMoney(row.unitPrice), cols.unit - mm(2), amountY, font, 8, BLACK)
    if (sheet.showLineImages) {
      const picture = images.get(`line:${row.position}`)
      if (picture) {
        const pad = mm(1)
        const fitted = fitThumb(picture, Math.max(mm(4), cols.image - cols.unit - pad * 2), mm(16))
        page.drawImage(picture, {
          x: cols.unit + pad,
          y: top - height + mm(1),
          width: fitted.width,
          height: fitted.height,
        })
      }
    }
  } else {
    drawRight(page, sheetMoney(row.unitPrice), cols.qty - mm(2), amountY, font, 8, BLACK)
    drawRight(page, sheetQuantity(row.quantity), cols.total - mm(2), amountY, font, 8, BLACK)
  }
  drawRight(page, sheetMoney(row.lineTotal), right - mm(2), amountY, bold, 8, BLACK)
  return cursor + heightMm
}

/** About 90px on screen. Width stays inside the cell after the same inset on both sides. */
function fitThumb(image: PDFImage, maxWidth: number, maxHeight: number): { width: number; height: number } {
  const scale = Math.min(maxWidth / image.width, maxHeight / image.height)
  return { width: image.width * scale, height: image.height * scale }
}

function drawLine(
  page: PDFPage,
  line: SheetLine,
  x: number,
  cursor: number,
  font: PDFFont,
  images: Map<string, PDFImage>,
  cellRight: number,
): number {
  if (line.kind === 'image') {
    const image = images.get(line.cardId)
    const pad = mm(4)
    if (image) {
      const available = Math.max(mm(8), cellRight - (x + pad) - pad)
      const maxHeight = line.cardId === 'assembly' ? mm(24) : mm(16)
      const fitted = fitThumb(image, available, maxHeight)
      page.drawImage(image, {
        x: x + pad,
        y: PAGE_HEIGHT - mm(cursor + 2) - fitted.height,
        width: fitted.width,
        height: fitted.height,
      })
    }
    return cursor + 22
  }
  const indent = line.tone === 'title' ? 0 : mm(4)
  const y = PAGE_HEIGHT - mm(cursor)
  page.drawText(line.text, { x: x + indent, y, size: 8, font, color: BLACK })
  if (line.tone === 'lead') {
    const width = font.widthOfTextAtSize(line.text, 8)
    page.drawLine({
      start: { x: x + indent, y: y - 1.5 },
      end: { x: x + indent + width, y: y - 1.5 },
      thickness: 0.4,
      color: BLACK,
    })
  }
  return cursor + 4.2
}

function drawClosing(page: PDFPage, sheet: SheetModel, left: number, right: number, cursor: number, font: PDFFont, bold: PDFFont) {
  const lines = sheetTotalLines(sheet)
  const tableWidth = mm(78)
  const rowHeight = mm(7)
  const x = right - tableWidth
  let top = PAGE_HEIGHT - mm(cursor + 4)
  for (const line of lines) {
    const y = top - rowHeight
    const color = line.emphasis ? WHITE : BLACK
    const face = line.emphasis ? bold : font
    page.drawRectangle({
      x,
      y,
      width: tableWidth,
      height: rowHeight,
      borderColor: LINE,
      borderWidth: 0.7,
      color: line.emphasis ? GREEN : PAPER,
    })
    const textY = y + mm(2.2)
    page.drawText(line.label, { x: x + mm(2.5), y: textY, size: 10, font: face, color })
    const amountWidth = face.widthOfTextAtSize(line.amount, 10)
    page.drawText(line.amount, { x: x + tableWidth - mm(2.5) - amountWidth, y: textY, size: 10, font: face, color })
    top = y
  }
  let y = cursor + 4 + lines.length * 7 + 6
  if (sheet.signedByName) {
    const signed = sheet.locale === 'en' ? 'Digitally signed by' : 'Firmado digitalmente por'
    const date = sheet.locale === 'en' ? 'Date' : 'Fecha'
    for (const line of [`${signed}: ${sheet.signedByName}`, `Email: ${sheet.signedByEmail}`, `${date}: ${sheet.signedAtLabel}`]) {
      const width = bold.widthOfTextAtSize(line, 9)
      page.drawText(line, { x: (PAGE_WIDTH - width) / 2, y: PAGE_HEIGHT - mm(y), size: 9, font: bold, color: INK })
      y += 4.2
    }
    y += 3
  }
  const notes = `${sheet.locale === 'en' ? 'Notes' : 'Notas'}:`
  page.drawText(notes, { x: left, y: PAGE_HEIGHT - mm(y), size: 9, font: bold, color: INK })
  y += 4
  sheet.notes.split('\n').forEach((line) => {
    wrapToWidth(line, bold, 7, right - left).forEach((part) => {
      page.drawText(part, { x: left, y: PAGE_HEIGHT - mm(y), size: 7, font: bold, color: INK })
      y += 3.2
    })
  })
}

function wrapToWidth(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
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

function drawFooter(page: PDFPage, sheet: SheetModel, pageNumber: number, total: number, footer: PDFImage, font: PDFFont) {
  paintFooter(page, footer, font, [...sheet.addressLines, `Tel: ${sheet.phone}`, sheet.email], pageNumber, total)
}

function columns(left: number, right: number, withImage: boolean, withItem: boolean) {
  const width = right - left
  if (!withItem) {
    return {
      item: left,
      desc: left + width * 0.56,
      unit: left + width * 0.56,
      image: left + width * 0.74,
      qty: left + width * 0.74,
      total: left + width * 0.84,
    }
  }
  const item = left + Math.min(mm(14), width * 0.08)
  const rest = right - item
  if (!withImage) {
    return {
      item,
      desc: item + rest * 0.5,
      qty: item + rest * 0.66,
      unit: item + rest * 0.82,
      image: item + rest * 0.82,
      total: item + rest * 0.82,
    }
  }
  return {
    item,
    desc: item + rest * 0.42,
    qty: item + rest * 0.56,
    unit: item + rest * 0.7,
    image: item + rest * 0.84,
    total: item + rest * 0.84,
  }
}

function center(page: PDFPage, text: string, from: number, to: number, y: number, font: PDFFont, size: number) {
  const width = font.widthOfTextAtSize(text, size)
  page.drawText(text, { x: from + (to - from - width) / 2, y, size, font, color: BLACK })
}

function drawRight(page: PDFPage, text: string, right: number, y: number, font: PDFFont, size: number, color: RGB) {
  page.drawText(text, { x: right - font.widthOfTextAtSize(text, size), y, size, font, color })
}

function drawRightPair(page: PDFPage, label: string, value: string, right: number, y: number, font: PDFFont, bold: PDFFont) {
  const valueWidth = font.widthOfTextAtSize(value, 8)
  const labelWidth = label ? bold.widthOfTextAtSize(label, 8) : 0
  if (label) page.drawText(label, { x: right - valueWidth - labelWidth, y, size: 8, font: bold, color: INK })
  page.drawText(value, { x: right - valueWidth, y, size: 8, font, color: INK })
}

export { downloadPdf } from '@/shared/pdf/letterhead'
