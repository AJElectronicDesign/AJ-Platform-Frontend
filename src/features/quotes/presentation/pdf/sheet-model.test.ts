import { describe, expect, it } from 'vitest'
import type { CardResource } from '@/features/quotes/domain/assembly'
import type { QuotePreview } from '@/features/quotes/domain/preview'
import {
  addressLines,
  buildSheet,
  defaultSheetNotes,
  formatIssuedLine,
  formatLongDate,
  notesForLocale,
  sheetTotalLines,
} from '@/features/quotes/presentation/pdf/sheet-model'

function card(): CardResource {
  return {
    id: 'card-1',
    position: 1,
    name: 'GlueGun',
    includeComponents: true,
    includePcb: true,
    includeAssembly: true,
    components: {
      excelName: 'EMD.xlsx',
      mpnCount: 45,
      unavailableCount: null,
      leadTime: '3 a 6 días hábiles',
      mouserUsd: '1',
      mouserIvaUsd: '0',
      mouserAjUsd: '0',
      digikey: [],
      totalUsd: '1',
      totalCurrency: '10',
      perPiece: '1',
      chargedCurrency: '10',
    },
    pcb: {
      name: 'GlueGun',
      layers: '4 Layers. Top y Bottom 1oz FR4',
      size: '75x25',
      color: 'Verde',
      leadTime: '8 a 12 días hábiles',
      hasImage: true,
      purchaseUsd: '1',
      shippingUsd: '1',
      taxUsd: '0',
      releaseUsd: '0',
      totalUsd: '1',
      ajUsd: '0',
      totalCurrency: '10',
      perPiece: '1',
      chargedCurrency: '10',
    },
    assemblyService: {
      name: 'GlueGun',
      layers: '2 Layers',
      mpn: 45,
      smt: 115,
      th: 1,
      leadTime: '3 a 5 días hábiles',
      costUsd: '1',
      taxUsd: '0',
      ajUsd: '0',
      totalCurrency: '10',
      perPiece: '1',
      chargedCurrency: '10',
    },
  }
}

function preview(locale: 'es' | 'en' = 'es'): QuotePreview {
  return {
    persisted: false,
    locale,
    issuedOn: '2025-05-20',
    city: 'Zapopan, Jalisco',
    projectName: 'GlueGun',
    companyName: 'AJ Electronic Design',
    attentionTo: 'Departamento de Compras',
    requestedByName: 'Martinez Espinosa Gustavo Adolfo',
    requestedByEmail: 'GustavoAdolfo.Martinez@mx.bosch.com',
    paymentTerms: 'net_30',
    notes: null,
    addVat: true,
    showVatBreakdown: false,
    rows: [
      { position: 1, kind: 'components', cardId: 'card-1', description: 'Componentes', quantity: '10.0000', unitPrice: '767.1200', lineTotal: '7671.20' },
      { position: 2, kind: 'pcb', cardId: 'card-1', description: 'PCB', quantity: '10.0000', unitPrice: '596.9400', lineTotal: '5969.40' },
      { position: 3, kind: 'assembly', cardId: 'card-1', description: 'Ensamble', quantity: '10.0000', unitPrice: '612.4800', lineTotal: '6124.80' },
      { position: 4, kind: 'shipping', cardId: null, description: 'Envío', quantity: '1.0000', unitPrice: '250.0000', lineTotal: '250.00' },
    ],
    subtotal: '20015.40',
    vatAmount: '0.00',
    total: '20015.40',
    signedByName: 'Angeles Peña',
    signedByEmail: 'angeles@aj-electronic-design.com',
    signedAt: '2026-12-03T15:46:25.000Z',
    issuer: {
      legalName: 'AJ ELECTRONIC DESIGN S.A DE C.V',
      address: 'Enrique Díaz de León 157, Miguel de la Madrid, Zapopan, Jalisco',
      phone: '33 27 33 09 62',
      email: 'contact@aj-electronic-design.com',
    },
  }
}

describe('quote sheet', () => {
  it('formats the reference date and address', () => {
    expect(formatLongDate('2025-05-20', 'es')).toBe('Mayo 20, 2025')
    expect(formatIssuedLine('2025-05-20', 'Zapopan, Jalisco', 'es')).toBe('Mayo 20, 2025, Zapopan Jalisco.')
    expect(addressLines('Enrique Díaz de León 157, Miguel de la Madrid, Zapopan, Jalisco')).toEqual([
      'Enrique Díaz de León 157,',
      'Miguel de la Madrid.',
      'Zapopan Jalisco',
    ])
  })

  it('builds the Spanish rows from the card when the server description is a single line', () => {
    const sheet = buildSheet({
      preview: preview(),
      folio: 'Robert_004',
      currency: 'MXN',
      cards: [card()],
      shippingCompany: 'Bosch',
    })
    const text = sheet.rows.map((row) => row.lines.filter((line) => line.kind === 'text').map((line) => line.text))
    expect(text[0]).toEqual(['Components "GlueGun"', '45 MPN PUESTOS EN MEXICO', 'Tiempo de entrega 3 a 6 días hábiles'])
    expect(text[1]).toEqual([
      'Fabricación de PCB "GlueGun"',
      '4 Layers. Top y Bottom 1oz FR4 Color: Verde',
      'Size: 75x25',
      'Tiempo de entrega 8 a 12 días hábiles',
    ])
    expect(text[2]).toContain('115 SMT')
    expect(text[2].join(' ')).toContain('Incluye inspección visual, limpieza y empaque antiestático.')
    expect(text[3]).toEqual(['Envío GDL – Bosch', 'PAQUETE ASEGURADO'])
    expect(sheet.rows[1].lines.some((line) => line.kind === 'image' && line.cardId === 'card-1')).toBe(true)
    expect(sheet.rows[1].lines.some((line) => line.kind === 'image' && line.cardId === 'assembly')).toBe(false)
    expect(sheet.rows[3].lines.some((line) => line.kind === 'image')).toBe(true)
    expect(sheet.notes).toBe(defaultSheetNotes('es'))
    expect(sheetTotalLines(sheet).map((line) => line.label)).toEqual(['Total'])
  })

  it('puts the assembly PCB thumbnail after the lead time, only on the fabrication row', () => {
    const sheet = buildSheet({
      preview: preview(),
      folio: 'Robert_004',
      currency: 'MXN',
      cards: [card()],
      shippingCompany: 'Bosch',
      assemblyHasImage: true,
    })
    const pcb = sheet.rows[1]?.lines ?? []
    const leadAt = pcb.findIndex((line) => line.kind === 'text' && line.text.startsWith('Tiempo de entrega'))
    const imageAt = pcb.findIndex((line) => line.kind === 'image' && line.cardId === 'assembly')
    expect(leadAt).toBeGreaterThan(0)
    expect(imageAt).toBe(pcb.length - 1)
    expect(imageAt).toBeGreaterThan(leadAt)
    expect(sheet.rows[0]?.lines.some((line) => line.kind === 'image' && line.cardId === 'assembly')).toBe(false)
    expect(sheet.rows[3]?.lines.some((line) => line.kind === 'image' && line.cardId === 'assembly')).toBe(false)

    const hidden = buildSheet({
      preview: preview(),
      folio: 'Robert_004',
      currency: 'MXN',
      cards: [card()],
      shippingCompany: 'Bosch',
    })
    expect(hidden.rows.some((row) => row.lines.some((line) => line.kind === 'image' && line.cardId === 'assembly'))).toBe(false)
  })

  it('lists subtotal, VAT and total when VAT is added on top', () => {
    const sheet = buildSheet({
      preview: { ...preview(), addVat: false, showVatBreakdown: true, vatAmount: '3203.26', total: '23218.66' },
      folio: 'Robert_004',
      currency: 'MXN',
      cards: [card()],
      shippingCompany: 'Bosch',
    })
    expect(sheetTotalLines(sheet).map((line) => line.label)).toEqual(['Subtotal', 'IVA', 'Total'])
    const english = buildSheet({
      preview: { ...preview('en'), addVat: false, showVatBreakdown: true },
      folio: 'Robert_004',
      currency: 'MXN',
      cards: [card()],
      shippingCompany: 'Bosch',
    })
    expect(sheetTotalLines(english).map((line) => line.label)).toEqual(['Subtotal', 'VAT', 'Total'])
  })

  it('builds a complete English sheet without Spanish row labels', () => {
    const sheet = buildSheet({
      preview: preview('en'),
      folio: 'Robert_004',
      currency: 'MXN',
      cards: [card()],
      shippingCompany: 'Bosch',
    })
    const joined = sheet.rows
      .flatMap((row) => row.lines)
      .filter((line) => line.kind === 'text')
      .map((line) => line.text)
      .join('\n')
    expect(joined).toContain('PCB fabrication "GlueGun"')
    expect(joined).toContain('45 MPN PLACED IN MEXICO')
    expect(joined).toContain('Lead time 8 a 12 días hábiles')
    expect(joined).toContain('Assembly "GlueGun"')
    expect(joined.replaceAll('\n', ' ')).toContain('Includes visual inspection, cleaning, and antistatic packaging.')
    expect(joined).toContain('Shipping GDL – Bosch')
    expect(joined).toContain('INSURED PACKAGE')
    expect(joined).not.toMatch(/Fabricación|Ensamble|Envío|PUESTOS|Incluye|Tiempo de entrega/)
    expect(sheet.notes).toBe(defaultSheetNotes('en'))
    expect(notesForLocale(defaultSheetNotes('es'), 'en')).toBe(defaultSheetNotes('en'))
  })

  it('does not reserve logo space when the client has no logo', () => {
    const source = preview()
    source.rows = Array.from({ length: 23 }, (_, index) => ({
      position: index + 1,
      kind: 'custom' as const,
      cardId: null,
      description: `Linea ${index + 1}`,
      quantity: '1.0000',
      unitPrice: '1.0000',
      lineTotal: '1.00',
    }))
    const sheet = buildSheet({
      preview: source,
      folio: 'Robert_004',
      currency: 'MXN',
      cards: [],
      shippingCompany: 'Bosch',
    })
    expect(sheet.hasClientLogo).toBe(false)
    expect(sheet.pages[0]?.rows).toHaveLength(23)
  })

  it('reserves space for the data block only when a client logo exists', () => {
    const source = preview()
    source.rows = Array.from({ length: 23 }, (_, index) => ({
      position: index + 1,
      kind: 'custom' as const,
      cardId: null,
      description: `Linea ${index + 1}`,
      quantity: '1.0000',
      unitPrice: '1.0000',
      lineTotal: '1.00',
    }))
    const sheet = buildSheet({
      preview: source,
      folio: 'Robert_004',
      currency: 'MXN',
      cards: [],
      shippingCompany: 'Bosch',
      hasClientLogo: true,
    })
    expect(sheet.hasClientLogo).toBe(true)
    expect(sheet.pages[0]?.rows).toHaveLength(22)
    expect(sheet.pages[1]?.rows.map((row) => row.sourceIndex)).toContain(22)
  })

  it('keeps a saved multiline description', () => {
    const source = preview()
    source.rows[0].description = 'Components "Editada"\n10 MPN PUESTOS EN MEXICO'
    const sheet = buildSheet({
      preview: source,
      folio: 'Robert_004',
      currency: 'MXN',
      cards: [card()],
      shippingCompany: 'Bosch',
    })
    expect(sheet.rows[0].lines.filter((line) => line.kind === 'text').map((line) => line.text)[0]).toBe('Components "Editada"')
  })
})


describe('long description lines', () => {
  it('wraps a long detail line and marks the extra pieces as continued', () => {
    const source = preview()
    source.rows[0].description = 'Componentes "AJ"\n10 no disponibles - envía Cliente de Prueba con Nombre Largo SA de CV'
    const sheet = buildSheet({ preview: source, folio: 'X', currency: 'MXN', cards: [card()], shippingCompany: 'Bosch' })
    const lines = sheet.rows[0].lines.filter((line) => line.kind === 'text')
    expect(lines.length).toBe(3)
    expect(lines[1]).toMatchObject({ tone: 'muted' })
    expect(lines[2]).toMatchObject({ tone: 'muted', continued: true })
    expect(lines.slice(1).map((line) => line.text).join(' ')).toBe('10 no disponibles - envía Cliente de Prueba con Nombre Largo SA de CV')
  })

  it('wraps shorter when the sheet has the Ítem and Imagen columns', () => {
    const source = preview()
    source.rows[0].description = 'Componentes "AJ"\n10 no disponibles - envía Controladora Mabe SA de CV'
    const plain = buildSheet({ preview: source, folio: 'X', currency: 'MXN', cards: [card()], shippingCompany: 'Bosch' })
    const narrow = buildSheet({ preview: source, folio: 'X', currency: 'MXN', cards: [card()], shippingCompany: 'Bosch', showItemColumn: true, showLineImages: true })
    expect(plain.rows[0].lines.filter((line) => line.kind === 'text').length).toBe(2)
    expect(narrow.rows[0].lines.filter((line) => line.kind === 'text').length).toBe(3)
  })
})

