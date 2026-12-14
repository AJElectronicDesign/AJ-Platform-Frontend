import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib'
import logoUrl from '@/shared/assets/images/logo.png'
import footerUrl from '@/shared/assets/images/quote/footer-corner-ref.png'
import headerUrl from '@/shared/assets/images/quote/header-bar.png'

export const PAGE_WIDTH = 595.28
export const PAGE_HEIGHT = 841.89
export const INK = rgb(0.1, 0.12, 0.14)
export const BLACK = rgb(0, 0, 0)
export const LINE = rgb(0.45, 0.5, 0.55)
export const RULE = rgb(0.75, 0.78, 0.8)
export const PAPER = rgb(1, 1, 1)
export const GREEN = rgb(0.12, 0.48, 0.23)
export const WHITE = rgb(1, 1, 1)

export const mm = (value: number) => (value * 72) / 25.4

export interface Letterhead {
  logo: PDFImage
  header: PDFImage
  footer: PDFImage
  font: PDFFont
  bold: PDFFont
}

export async function loadLetterhead(doc: PDFDocument): Promise<Letterhead> {
  const [font, bold, logo, header, footer] = await Promise.all([
    doc.embedFont(StandardFonts.Helvetica),
    doc.embedFont(StandardFonts.HelveticaBold),
    embedUrl(doc, logoUrl),
    embedUrl(doc, headerUrl),
    embedUrl(doc, footerUrl),
  ])
  return { font, bold, logo, header, footer }
}

export function paintLetterhead(page: PDFPage, logo: PDFImage, header: PDFImage): { left: number; right: number } {
  const left = mm(12)
  const right = PAGE_WIDTH - mm(12)
  page.drawImage(logo, { x: left, y: PAGE_HEIGHT - mm(22), width: mm(16), height: mm(16) })
  const artWidth = right - left - mm(20)
  const artHeight = artWidth * (header.height / header.width)
  page.drawImage(header, { x: left + mm(20), y: PAGE_HEIGHT - mm(4) - artHeight, width: artWidth, height: artHeight })
  return { left, right }
}

export function paintFooter(
  page: PDFPage,
  footer: PDFImage,
  font: PDFFont,
  lines: readonly string[],
  pageNumber: number,
  total: number,
): void {
  const width = mm(58)
  const height = width * (footer.height / footer.width)
  page.drawImage(footer, { x: PAGE_WIDTH - width, y: 0, width, height })
  page.drawText(`${pageNumber}/${total}`, { x: mm(12), y: mm(8), size: 9, font, color: BLACK })
  lines.forEach((line, index) => {
    const size = 8
    const textWidth = font.widthOfTextAtSize(line, size)
    page.drawText(line, {
      x: (PAGE_WIDTH - textWidth) / 2,
      y: mm(28 - index * 3.3),
      size,
      font,
      color: BLACK,
    })
  })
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

async function embedUrl(doc: PDFDocument, url: string): Promise<PDFImage> {
  const raw = (await fetch(url).then((response) => response.arrayBuffer())) as ArrayBuffer
  return doc.embedPng(new Uint8Array(raw))
}
