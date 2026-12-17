import type { CardResource, PaymentTerms } from '@/features/quotes/domain/assembly'
import { formatResultDecimal } from '@/features/quotes/domain/money'
import type { PreviewKind, QuotePreview } from '@/features/quotes/domain/preview'
import { getCatalog } from '@/shared/i18n'

export type SheetLocale = 'es' | 'en'

export type SheetLine =
  /** continued: second or later piece of a long line wrapped to fit the column. */
  | { kind: 'text'; text: string; tone: 'title' | 'muted' | 'lead'; continued?: boolean }
  | { kind: 'image'; cardId: string }

export interface SheetRow {
  sourceIndex: number
  position: number
  kind: PreviewKind
  cardId: string | null
  lines: SheetLine[]
  quantity: string
  unitPrice: string
  lineTotal: string
}

export interface SheetPage {
  rows: SheetRow[]
  first: boolean
  closing: boolean
}

export interface SheetModel {
  locale: SheetLocale
  issuedLine: string
  projectName: string
  folio: string
  companyName: string
  attentionTo: string
  requestedByEmail: string
  requestedByName: string
  paymentTerms: PaymentTerms
  rows: SheetRow[]
  pages: SheetPage[]
  showVatBreakdown: boolean
  /** True when prices already include VAT, so the footer shows only Total. */
  addVat: boolean
  currency: string
  subtotal: string
  vatAmount: string
  total: string
  signedByName: string
  signedByEmail: string
  signedAtLabel: string
  notes: string
  addressLines: string[]
  phone: string
  email: string
  hasClientLogo: boolean
  showLineImages: boolean
  showItemColumn: boolean
}

const PAGE_MM = 297
const HEADER_MM = 32
const FOOTER_MM = 38
const INTRO_MM = 40
const TITLE_MM = 8
const HEAD_MM = 8
const LINE_MM = 4.2
const ROW_PAD_MM = 3
const IMAGE_MM = 22

const DEFAULT_NOTES = {
  es: [
    '-Los costos son calculados de acuerdo con el volumen solicitado, en caso de necesitar diferente volumen favor de solicitar cotización',
    '-Componentes sujetos a disponibilidad y precio de mercado',
    '-Para poder manufacturar su pedido es necesario que genere una orden de compra firmada por el responsable de su empresa',
    '-Vigencia de cotización: 8 días hábiles',
    '-El cliente se hace responsable de los archivos entregados para la fabricación de su producto, en dado caso de tener algún error se debe hacer cargo de los gastos generados al 100%',
    '-Una vez iniciada el proceso de compra/fabricación, no se aceptan cambios en el diseño a menos de que se paguen los cambios a realizar.',
  ].join('\n'),
  en: [
    '-Costs are calculated for the requested volume. Request a new quote if you need a different volume',
    '-Components are subject to availability and market price',
    '-Manufacturing the order requires a purchase order signed by the person responsible at your company',
    '-Quote validity: 8 business days',
    '-The client is responsible for the files delivered to manufacture the product. If those files contain an error, the client covers 100% of the resulting cost',
    '-Once purchasing or manufacturing has started, design changes are accepted only when those changes are paid for.',
  ].join('\n'),
} as const

const TERMS: Record<SheetLocale, Record<PaymentTerms, string>> = {
  es: { net_30: '30 días', net_60: '60 días', net_90: '90 días', net_120: '120 días' },
  en: { net_30: '30 days', net_60: '60 days', net_90: '90 days', net_120: '120 days' },
}

export function defaultSheetNotes(locale: SheetLocale): string {
  return DEFAULT_NOTES[locale]
}

export function notesForLocale(notes: string | null | undefined, locale: SheetLocale): string {
  const trimmed = notes?.trim() ?? ''
  if (!trimmed || trimmed === DEFAULT_NOTES.es || trimmed === DEFAULT_NOTES.en) {
    return DEFAULT_NOTES[locale]
  }
  return notes ?? ''
}

export function formatLongDate(iso: string, locale: SheetLocale): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (!match) return iso
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  const monthName = new Intl.DateTimeFormat(locale === 'es' ? 'es-MX' : 'en-US', {
    month: 'long',
    timeZone: 'UTC',
  }).format(date)
  const titled = monthName.charAt(0).toUpperCase() + monthName.slice(1)
  return `${titled} ${day}, ${year}`
}

export function formatIssuedLine(iso: string, city: string | null, locale: SheetLocale): string {
  const place = (city ?? '').replace(/,\s*/g, ' ').replace(/\s+/g, ' ').trim().replace(/\.$/, '')
  const date = formatLongDate(iso, locale)
  return place ? `${date}, ${place}.` : `${date}.`
}

export function formatSignedAt(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

export function addressLines(address: string): string[] {
  if (address.includes('\n')) {
    return address.split('\n').map((line) => line.trim()).filter(Boolean)
  }
  const parts = address.split(',').map((part) => part.trim()).filter(Boolean)
  if (parts.length >= 4) {
    return [`${parts[0]},`, `${parts[1]}.`, parts.slice(2).join(' ')]
  }
  if (parts.length === 3) {
    return [`${parts[0]},`, `${parts[1]}.`, parts[2]]
  }
  return [address]
}

export function sheetMoney(value: string): string {
  const money = formatResultDecimal(value)
  const negative = money.startsWith('-')
  const body = negative ? money.slice(1) : money
  const [ints = '0', frac = '00'] = body.split('.')
  const grouped = ints.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${negative ? '-' : ''}$${grouped}.${frac}`
}

export function sheetQuantity(value: string): string {
  return value.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
}

export function termsLabel(terms: PaymentTerms, locale: SheetLocale): string {
  return TERMS[locale][terms]
}

export interface SheetTotalLine {
  label: string
  amount: string
  emphasis: boolean
}

/** Footer rows. `addVat` false shows Subtotal, VAT and Total. `addVat` true shows only Total. */
export function sheetTotalLines(sheet: {
  locale: SheetLocale
  addVat: boolean
  subtotal: string
  vatAmount: string
  total: string
}): SheetTotalLine[] {
  const copy = getCatalog(sheet.locale).quotes.form
  const total = { label: copy.total, amount: sheetMoney(sheet.total), emphasis: true }
  if (sheet.addVat) return [total]
  return [
    { label: copy.subtotal, amount: sheetMoney(sheet.subtotal), emphasis: false },
    { label: copy.vat, amount: sheetMoney(sheet.vatAmount), emphasis: false },
    total,
  ]
}

export function buildSheet(input: {
  preview: QuotePreview
  folio: string
  currency: string
  cards: CardResource[]
  shippingCompany: string
  hasClientLogo?: boolean
  showLineImages?: boolean
  showItemColumn?: boolean
  assemblyHasImage?: boolean
}): SheetModel {
  const locale: SheetLocale = input.preview.locale === 'en' ? 'en' : 'es'
  const layout = sheetLayout(input.showItemColumn ?? false, input.showLineImages ?? false)
  const rows = composeRows(input.preview, input.cards, input.shippingCompany, locale, input.assemblyHasImage ?? false, layout)
  const hasClientLogo = input.hasClientLogo ?? false
  const notes = notesForLocale(input.preview.notes, locale)
  const closingMm = closingHeight(input.preview.addVat, Boolean(input.preview.signedByName), notes)
  return {
    locale,
    issuedLine: formatIssuedLine(input.preview.issuedOn, input.preview.city, locale),
    projectName: input.preview.projectName ?? '',
    folio: input.folio,
    companyName: input.preview.companyName ?? '',
    attentionTo: input.preview.attentionTo ?? '',
    requestedByEmail: input.preview.requestedByEmail ?? '',
    requestedByName: input.preview.requestedByName ?? '',
    paymentTerms: input.preview.paymentTerms,
    rows,
    pages: paginate(rows, closingMm, hasClientLogo),
    showVatBreakdown: input.preview.showVatBreakdown,
    addVat: input.preview.addVat,
    currency: input.currency,
    subtotal: input.preview.subtotal,
    vatAmount: input.preview.vatAmount,
    total: input.preview.total,
    signedByName: input.preview.signedByName ?? '',
    signedByEmail: input.preview.signedByEmail ?? '',
    signedAtLabel: formatSignedAt(input.preview.signedAt),
    notes,
    addressLines: addressLines(input.preview.issuer.address),
    phone: input.preview.issuer.phone,
    email: input.preview.issuer.email,
    hasClientLogo,
    showLineImages: input.showLineImages ?? false,
    showItemColumn: input.showItemColumn ?? false,
  }
}

export function rowHeightMm(row: SheetRow): number {
  const text = row.lines.filter((line) => line.kind === 'text').length * LINE_MM + ROW_PAD_MM
  const image = row.lines.filter((line) => line.kind === 'image').length * IMAGE_MM
  return text + image
}

export function textLines(row: SheetRow): Extract<SheetLine, { kind: 'text' }>[] {
  return row.lines.filter((line): line is Extract<SheetLine, { kind: 'text' }> => line.kind === 'text')
}

function composeRows(
  preview: QuotePreview,
  cards: CardResource[],
  shippingCompany: string,
  locale: SheetLocale,
  assemblyHasImage: boolean,
  layout: SheetLayout,
): SheetRow[] {
  let cursor = 0
  let assemblyImagePlaced = false
  return preview.rows.map((row, sourceIndex) => {
    const card = resolveCard(row.cardId, row.kind, cards, cursor)
    if (!row.cardId && row.kind === 'components') cursor += 1
    const imageCardId = imageFor(row.kind, card, cards)
    let lines = insertImage(descriptionLines(row.description, row.kind, card, shippingCompany, locale, layout), row.kind, imageCardId)
    if (assemblyHasImage && row.kind === 'pcb' && !assemblyImagePlaced) {
      assemblyImagePlaced = true
      lines = [...lines, { kind: 'image', cardId: 'assembly' }]
    }
    return {
      sourceIndex,
      position: row.position,
      kind: row.kind,
      cardId: row.cardId ?? card?.id ?? null,
      lines,
      quantity: row.quantity,
      unitPrice: row.unitPrice,
      lineTotal: row.lineTotal,
    }
  })
}

function resolveCard(
  cardId: string | null,
  kind: PreviewKind,
  cards: CardResource[],
  cursor: number,
): CardResource | null {
  if (cardId) return cards.find((card) => card.id === cardId) ?? null
  if (kind !== 'components' && kind !== 'pcb' && kind !== 'assembly') return null
  const index = kind === 'components' ? cursor : Math.max(0, cursor - 1)
  return cards[index] ?? null
}

function imageFor(kind: PreviewKind, card: CardResource | null, cards: CardResource[]): string | null {
  if (kind === 'pcb' && card?.pcb.hasImage) return card.id
  if (kind === 'shipping') return cards.find((item) => item.pcb.hasImage)?.id ?? null
  return null
}

function descriptionLines(
  description: string,
  kind: PreviewKind,
  card: CardResource | null,
  shippingCompany: string,
  locale: SheetLocale,
  layout: SheetLayout,
): Extract<SheetLine, { kind: 'text' }>[] {
  const source = description.includes('\n')
    ? description.split('\n')
    : card || kind === 'shipping'
      ? compose(kind, card, shippingCompany, locale)
      : [description]
  return source.flatMap((text, index) => wrapLine(text, toneOf(text, index), layout))
}

export type SheetLayout = 'plain' | 'item' | 'itemImage'

export function sheetLayout(showItemColumn: boolean, showLineImages: boolean): SheetLayout {
  if (!showItemColumn) return 'plain'
  return showLineImages ? 'itemImage' : 'item'
}

/** Characters per line that fit the description column (8pt, PDF and screen). */
const WRAP: Record<SheetLayout, { title: number; detail: number }> = {
  plain: { title: 64, detail: 52 },
  item: { title: 56, detail: 46 },
  itemImage: { title: 46, detail: 38 },
}

function wrapLine(text: string, tone: 'title' | 'muted' | 'lead', layout: SheetLayout): Extract<SheetLine, { kind: 'text' }>[] {
  const limit = tone === 'title' ? WRAP[layout].title : WRAP[layout].detail
  if (text.length <= limit) return [{ kind: 'text', text, tone }]
  const words = text.split(' ')
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    const next = current ? `${current} ${word}` : word
    if (next.length > limit && current) {
      lines.push(current)
      current = word
    } else {
      current = next
    }
  }
  if (current) lines.push(current)
  return lines.map((line, index) => (index === 0 ? { kind: 'text', text: line, tone } : { kind: 'text', text: line, tone, continued: true }))
}

function compose(kind: PreviewKind, card: CardResource | null, shippingCompany: string, locale: SheetLocale): string[] {
  const english = locale === 'en'
  if (kind === 'components' && card) {
    const name = card.name
    return compact([
      `Components "${name}"`,
      card.components.mpnCount != null ? `${card.components.mpnCount} MPN ${english ? 'PLACED IN MEXICO' : 'PUESTOS EN MEXICO'}` : '',
      lead(card.components.leadTime, english),
    ])
  }
  if (kind === 'pcb' && card) {
    const name = card.pcb.name || card.name
    const color = [card.pcb.layers, card.pcb.color ? `Color: ${card.pcb.color}` : ''].filter(Boolean).join(' ')
    return compact([
      `${english ? 'PCB fabrication' : 'Fabricación de PCB'} "${name}"`,
      color,
      card.pcb.size ? `Size: ${card.pcb.size}` : '',
      lead(card.pcb.leadTime, english),
    ])
  }
  if (kind === 'assembly' && card) {
    const service = card.assemblyService
    const name = service.name || card.name
    return compact([
      `${english ? 'Assembly' : 'Ensamble'} "${name}"`,
      service.layers ?? '',
      service.mpn != null ? `${service.mpn} MPN` : '',
      service.smt != null ? `${service.smt} SMT` : '',
      service.th != null ? `${service.th} TH` : '',
      english
        ? 'Includes visual inspection, cleaning, and antistatic packaging.'
        : 'Incluye inspección visual, limpieza y empaque antiestático.',
      lead(service.leadTime, english),
    ])
  }
  if (kind === 'shipping') {
    const company = shippingCompany || ''
    return [
      english ? `Shipping GDL – ${company}` : `Envío GDL – ${company}`,
      english ? 'INSURED PACKAGE' : 'PAQUETE ASEGURADO',
    ]
  }
  return []
}

function lead(value: string | null, english: boolean): string {
  const trimmed = value?.trim() ?? ''
  if (!trimmed) return ''
  return english ? `Lead time ${trimmed}` : `Tiempo de entrega ${trimmed}`
}

function compact(lines: string[]): string[] {
  return lines.map((line) => line.trim()).filter(Boolean)
}

function toneOf(text: string, index: number): 'title' | 'muted' | 'lead' {
  if (/^(Tiempo de entrega|Lead time)\b/i.test(text.trim())) return 'lead'
  if (index === 0) return 'title'
  return 'muted'
}

function insertImage(
  lines: Extract<SheetLine, { kind: 'text' }>[],
  kind: PreviewKind,
  cardId: string | null,
): SheetLine[] {
  if (!cardId || (kind !== 'pcb' && kind !== 'shipping')) return lines
  const image: SheetLine = { kind: 'image', cardId }
  if (kind === 'shipping') return [...lines, image]
  const leadIndex = lines.findIndex((line) => line.tone === 'lead')
  if (leadIndex < 0) return [...lines, image]
  return [...lines.slice(0, leadIndex), image, ...lines.slice(leadIndex)]
}

function paginate(rows: SheetRow[], closingMm: number, hasClientLogo: boolean): SheetPage[] {
  const pages: SheetPage[] = []
  let current: SheetRow[] = []
  let used = 0
  const budget = (first: boolean) =>
    PAGE_MM - HEADER_MM - FOOTER_MM - HEAD_MM - (first ? INTRO_MM + TITLE_MM + (hasClientLogo ? 8 : 0) : 0)

  rows.forEach((row) => {
    const height = rowHeightMm(row)
    const first = pages.length === 0 && current.length === 0
    const room = budget(pages.length === 0)
    if (current.length > 0 && used + height > room) {
      pages.push({ rows: current, first: pages.length === 0, closing: false })
      current = []
      used = 0
    }
    current.push(row)
    used += height
    void first
  })

  const room = budget(pages.length === 0)
  if (current.length > 0 && used + closingMm <= room) {
    pages.push({ rows: current, first: pages.length === 0, closing: true })
    return pages
  }
  if (current.length > 0) {
    pages.push({ rows: current, first: pages.length === 0, closing: false })
  }
  pages.push({ rows: [], first: pages.length === 0, closing: true })
  return pages
}

function closingHeight(addVat: boolean, signed: boolean, notes: string): number {
  const totals = addVat ? 12 : 26
  const signature = signed ? 16 : 0
  const noteLines = notes ? notes.split('\n').length : 0
  return totals + signature + (noteLines > 0 ? 6 + noteLines * 3.4 : 0)
}
