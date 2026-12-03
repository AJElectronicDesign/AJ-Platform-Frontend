import { PDFDocument, StandardFonts, rgb, type PDFPage, type PDFImage } from 'pdf-lib'
import type { QuotePreview } from '@/features/quotes/domain/preview'
import logoUrl from '@/shared/assets/images/aj-logo.png'

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const MARGIN = 40
const FOOTER = 64
const GREEN = rgb(0.05, 0.46, 0.43)
const INK = rgb(0.06, 0.09, 0.16)
const MUTED = rgb(0.39, 0.45, 0.55)

const chrome = {
  es: {
    quote: 'Cotización',
    project: 'Nombre proyecto',
    company: 'Empresa',
    attention: 'Atención a',
    requested: 'Solicitud por',
    terms: 'Término de pago',
    description: 'Descripción',
    unit: 'Costo unitario',
    quantity: 'Cantidad',
    total: 'Total',
    subtotal: 'Subtotal',
    vat: 'IVA 16%',
    notes: 'Notas',
    signed: 'Firmado digitalmente por',
    email: 'Email',
    date: 'Fecha',
    termsValue: { net_30: '30 días', net_60: '60 días', net_90: '90 días', net_120: '120 días' },
  },
  en: {
    quote: 'Quote',
    project: 'Project name',
    company: 'Company',
    attention: 'Attention to',
    requested: 'Requested by',
    terms: 'Payment terms',
    description: 'Description',
    unit: 'Unit cost',
    quantity: 'Quantity',
    total: 'Total',
    subtotal: 'Subtotal',
    vat: 'VAT 16%',
    notes: 'Notes',
    signed: 'Digitally signed by',
    email: 'Email',
    date: 'Date',
    termsValue: { net_30: '30 days', net_60: '60 days', net_90: '90 days', net_120: '120 days' },
  },
} as const

export async function buildQuotePdf(options: {
  preview: QuotePreview
  folio: string
  currency: string
  clientLogo?: Uint8Array | null
  pcbImages?: Record<string, Uint8Array>
}): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const logoRaw = (await fetch(logoUrl).then((response) => response.arrayBuffer())) as ArrayBuffer
  const logo = await doc.embedPng(new Uint8Array(logoRaw))
  const clientLogo = options.clientLogo ? await embedAny(doc, Uint8Array.from(options.clientLogo)) : null
  const copy = chrome[options.preview.locale]
  const pages: PDFPage[] = []

  const drawFooter = (page: PDFPage, index: number, total: number) => {
    page.drawRectangle({ x: PAGE_WIDTH - 28, y: 0, width: 28, height: 28, color: GREEN })
    const issuer = options.preview.issuer
    const line = `${issuer.address}. Tel: ${issuer.phone}. ${issuer.email}`
    page.drawText(line, { x: MARGIN, y: 28, size: 8, font, color: MUTED, maxWidth: PAGE_WIDTH - 90 })
    page.drawText(`${index}/${total}`, { x: PAGE_WIDTH - MARGIN - 24, y: PAGE_HEIGHT - 28, size: 9, font, color: MUTED })
  }

  let page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT])
  pages.push(page)
  let y = PAGE_HEIGHT - MARGIN

  page.drawImage(logo, { x: MARGIN, y: y - 36, width: 36, height: 36 })
  page.drawText(options.preview.issuer.legalName, { x: MARGIN + 46, y: y - 16, size: 11, font: bold, color: INK })
  y -= 56
  page.drawText(`${options.preview.issuedOn}, ${options.preview.city}`, { x: MARGIN, y, size: 10, font, color: INK })
  y -= 18
  if (clientLogo) {
    page.drawImage(clientLogo, { x: MARGIN, y: y - 28, width: 48, height: 28 })
    y -= 36
  }
  page.drawText(`${copy.project}: ${options.preview.projectName}`, { x: MARGIN, y, size: 11, font: bold, color: INK })
  y -= 16
  const block = [
    `${copy.quote}: ${options.folio}`,
    `${copy.company}: ${options.preview.companyName}`,
    `${copy.attention}: ${options.preview.attentionTo}`,
    `${copy.requested}: ${[options.preview.requestedByEmail, options.preview.requestedByName].filter(Boolean).join(' · ')}`,
    `${copy.terms}: ${copy.termsValue[options.preview.paymentTerms]}`,
  ]
  for (const line of block) {
    page.drawText(line, { x: MARGIN, y, size: 9, font, color: INK })
    y -= 12
  }
  y -= 8
  page.drawText(copy.quote, { x: MARGIN, y, size: 14, font: bold, color: GREEN })
  y -= 18

  const columns = [MARGIN, 330, 400, 470]
  const drawTableHead = () => {
    page.drawText(copy.description, { x: columns[0], y, size: 8, font: bold, color: MUTED })
    page.drawText(copy.unit, { x: columns[1], y, size: 8, font: bold, color: MUTED })
    page.drawText(copy.quantity, { x: columns[2], y, size: 8, font: bold, color: MUTED })
    page.drawText(`${copy.total} ${options.currency}`, { x: columns[3], y, size: 8, font: bold, color: MUTED })
    y -= 8
    page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_WIDTH - MARGIN, y }, thickness: 0.5, color: GREEN })
    y -= 14
  }
  drawTableHead()

  for (const row of options.preview.rows) {
    const lines = row.description.split('\n')
    const imageBytes = row.kind === 'pcb' && row.cardId ? options.pcbImages?.[row.cardId] : undefined
    const image = imageBytes ? await embedAny(doc, imageBytes as Uint8Array<ArrayBuffer>) : null
    const height = Math.max(lines.length * 11, image ? 48 : 0) + 8
    if (y - height < FOOTER + 20) {
      page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT])
      pages.push(page)
      y = PAGE_HEIGHT - MARGIN
      page.drawText(options.preview.issuer.legalName, { x: MARGIN, y, size: 9, font: bold, color: INK })
      y -= 16
      page.drawText(`${options.preview.issuedOn}, ${options.preview.city}`, { x: MARGIN, y, size: 8, font, color: MUTED })
      y -= 16
      drawTableHead()
    }
    if (image) {
      page.drawImage(image, { x: MARGIN, y: y - 40, width: 48, height: 36 })
    }
    const textX = image ? MARGIN + 56 : MARGIN
    lines.forEach((line, lineIndex) => {
      page.drawText(line.slice(0, 70), { x: textX, y: y - lineIndex * 11, size: 8, font, color: INK })
    })
    page.drawText(money(row.unitPrice), { x: columns[1], y, size: 8, font, color: INK })
    page.drawText(trim(row.quantity), { x: columns[2], y, size: 8, font, color: INK })
    page.drawText(money(row.lineTotal), { x: columns[3], y, size: 8, font: bold, color: INK })
    y -= height
  }

  y -= 8
  if (options.preview.showVatBreakdown) {
    page.drawText(`${copy.subtotal}: ${money(options.preview.subtotal)} ${options.currency}`, { x: columns[2] - 40, y, size: 9, font, color: INK })
    y -= 12
    page.drawText(`${copy.vat}: ${money(options.preview.vatAmount)} ${options.currency}`, { x: columns[2] - 40, y, size: 9, font, color: INK })
    y -= 12
  }
  page.drawText(`${copy.total} ${options.currency}: ${money(options.preview.total)}`, {
    x: columns[2] - 40,
    y,
    size: 11,
    font: bold,
    color: INK,
  })
  y -= 22
  if (options.preview.signedByName) {
    page.drawText(`${copy.signed}: ${options.preview.signedByName}`, { x: MARGIN, y, size: 9, font, color: INK })
    y -= 12
    page.drawText(`${copy.email}: ${options.preview.signedByEmail ?? ''}`, { x: MARGIN, y, size: 9, font, color: INK })
    y -= 12
    page.drawText(`${copy.date}: ${options.preview.signedAt ?? ''}`, { x: MARGIN, y, size: 9, font, color: INK })
    y -= 16
  }
  if (options.preview.notes) {
    page.drawText(copy.notes, { x: MARGIN, y, size: 10, font: bold, color: INK })
    y -= 12
    for (const line of options.preview.notes.split('\n')) {
      if (y < FOOTER + 16) break
      page.drawText(line.slice(0, 110), { x: MARGIN, y, size: 8, font, color: INK })
      y -= 11
    }
  }

  pages.forEach((item, index) => drawFooter(item, index + 1, pages.length))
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

function money(value: string): string {
  const [ints = '0', frac = '00'] = value.split('.')
  return `${ints.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${frac.slice(0, 2).padEnd(2, '0')}`
}

function trim(value: string): string {
  return value.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
}

export function downloadPdf(bytes: Uint8Array, filename: string): void {
  const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
